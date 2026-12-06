import { getSupabaseAdmin } from './supabaseAdmin';

export interface GoldPriceRow {
  id: string;
  brand: string;
  buyback_price: number;
  sell_price: number | null;
  source: string;
  fetched_at: string;
}

export interface GoldSyncResult {
  prices: GoldPriceRow[];
  price_source_status: 'live_synced' | 'cached_fallback';
  fetched_at: string;
  source?: string;
  error_message?: string;
}

interface ParsedBrandPrice {
  brand: 'Antam' | 'UBS' | 'Galeri24';
  buyback_price: number;
  sell_price: number | null;
  source: string;
}

const STALE_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5000;
const TROY_OUNCE_TO_GRAM = 31.1034768;

const GALERI24_URL = 'https://galeri24.co.id/harga-emas';
const PEGADAIAN_TABLE_URL =
  'https://sahabat.pegadaian.co.id/gold/prices/table?interval=7&isRequest=true';
const PEGADAIAN_SAVINGS_URL = 'https://sahabat.pegadaian.co.id/gold/prices/savings';
const GOLD_SPOT_URL = 'https://api.gold-api.com/price/XAU';
const FX_IDR_URL = 'https://open.er-api.com/v6/latest/USD';

export function isGoldPriceStale(fetchedAt: string | null | undefined): boolean {
  if (!fetchedAt) return true;
  const ts = new Date(fetchedAt).getTime();
  if (Number.isNaN(ts)) return true;
  return Date.now() - ts > STALE_MS;
}

async function fetchWithTimeout(url: string, accept = 'application/json'): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'CelenganKita/1.0',
        Accept: accept,
      },
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Tier 1 (Primary): Galeri 24 (Anak Usaha PT Pegadaian) — exact 1g sell & buyback prices
 * for ANTAM, UBS, and GALERI 24 from structured __NUXT_DATA__ payload.
 */
async function fetchFromGaleri24(): Promise<ParsedBrandPrice[]> {
  const res = await fetchWithTimeout(GALERI24_URL, 'text/html,application/xhtml+xml');
  const html = await res.text();
  const match = html.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) {
    throw new Error('Payload __NUXT_DATA__ Galeri24 tidak ditemukan');
  }

  const arr = JSON.parse(match[1]) as unknown[];
  const resolve = (val: unknown): unknown =>
    typeof val === 'number' && val >= 0 && val < arr.length ? arr[val] : val;

  const mapBrand = (vendorRaw: string): 'Antam' | 'UBS' | 'Galeri24' | null => {
    const v = vendorRaw.trim().toUpperCase();
    if (v === 'ANTAM') return 'Antam';
    if (v === 'UBS') return 'UBS';
    if (v === 'GALERI 24' || v === 'GALERI24') return 'Galeri24';
    return null;
  };

  const found = new Map<'Antam' | 'UBS' | 'Galeri24', ParsedBrandPrice>();

  for (const item of arr) {
    if (
      item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      'sellingPrice' in item &&
      'buybackPrice' in item &&
      'denomination' in item &&
      'vendorName' in item
    ) {
      const rec = item as Record<string, unknown>;
      const denom = Number(resolve(rec.denomination));
      if (denom !== 1) continue;

      const vendorName = String(resolve(rec.vendorName) || '');
      const brand = mapBrand(vendorName);
      if (!brand) continue;

      const buyback = Math.round(Number(resolve(rec.buybackPrice)) || 0);
      const sell = Math.round(Number(resolve(rec.sellingPrice)) || 0);
      if (buyback <= 0) continue;

      found.set(brand, {
        brand,
        buyback_price: buyback,
        sell_price: sell > 0 ? sell : null,
        source: 'Galeri 24 (PT Pegadaian)',
      });
    }
  }

  if (found.size < 3) {
    throw new Error(`Data Galeri24 tidak lengkap (${found.size}/3 brand ditemukan)`);
  }

  return Array.from(found.values());
}

/**
 * Tier 2 (Secondary): Official PT Pegadaian Public JSON API
 * - /gold/prices/table: official 1g sell price for ANTAM, UBS, GALERI 24
 * - /gold/prices/savings: official Pegadaian buyback price per 0.01g (x100 = per 1g)
 */
async function fetchFromPegadaianApi(): Promise<ParsedBrandPrice[]> {
  const [tableRes, savingsRes] = await Promise.all([
    fetchWithTimeout(PEGADAIAN_TABLE_URL),
    fetchWithTimeout(PEGADAIAN_SAVINGS_URL),
  ]);

  const tableJson = (await tableRes.json()) as {
    data?: Array<{
      namaVendor?: string;
      hargaMuliaDetails?: Array<{ berat?: number; hargaJual?: number; hargaBeli?: number | null }>;
    }>;
  };
  const savingsJson = (await savingsRes.json()) as {
    data?: { hargaBeli?: number; hargaJual?: number };
  };

  const baseBuyback = Math.round((Number(savingsJson.data?.hargaBeli) || 0) * 100);
  if (baseBuyback <= 0) {
    throw new Error('Harga buyback Pegadaian tidak valid');
  }

  const sellByBrand = new Map<'Antam' | 'UBS' | 'Galeri24', number>();
  for (const row of tableJson.data || []) {
    const v = String(row.namaVendor || '').trim().toUpperCase();
    const g1 = (row.hargaMuliaDetails || []).find((d) => Number(d.berat) === 1);
    const sell = Math.round(Number(g1?.hargaJual) || 0);
    if (sell <= 0) continue;
    if (v === 'ANTAM') sellByBrand.set('Antam', sell);
    else if (v === 'UBS') sellByBrand.set('UBS', sell);
    else if (v === 'GALERI 24' || v === 'GALERI24') sellByBrand.set('Galeri24', sell);
  }

  const brands: Array<'Antam' | 'UBS' | 'Galeri24'> = ['Antam', 'UBS', 'Galeri24'];
  return brands.map((brand) => ({
    brand,
    buyback_price: baseBuyback,
    sell_price: sellByBrand.get(brand) ?? null,
    source: 'PT Pegadaian (Sahabat Pegadaian API)',
  }));
}

/**
 * Tier 3 (Tertiary): Global Gold Spot (XAU/USD) + Live USD/IDR Exchange Rate
 */
async function fetchFromGlobalSpot(): Promise<ParsedBrandPrice[]> {
  const [spotRes, fxRes] = await Promise.all([
    fetchWithTimeout(GOLD_SPOT_URL),
    fetchWithTimeout(FX_IDR_URL),
  ]);

  const spotJson = (await spotRes.json()) as { price?: number };
  const fxJson = (await fxRes.json()) as { rates?: { IDR?: number } };

  const xauUsd = Number(spotJson.price) || 0;
  const usdIdr = Number(fxJson.rates?.IDR) || 0;
  if (xauUsd <= 0 || usdIdr <= 0) {
    throw new Error('Data XAU/USD atau kurs USD/IDR tidak valid');
  }

  const spotIdrPerGram = Math.round(((xauUsd / TROY_OUNCE_TO_GRAM) * usdIdr) / 1000) * 1000;
  const buybackEst = Math.round((spotIdrPerGram * 0.96) / 1000) * 1000;

  return [
    {
      brand: 'Antam',
      buyback_price: buybackEst,
      sell_price: Math.round((spotIdrPerGram * 1.1) / 1000) * 1000,
      source: 'Global Spot (gold-api.com + ExchangeRate-API)',
    },
    {
      brand: 'UBS',
      buyback_price: buybackEst,
      sell_price: Math.round((spotIdrPerGram * 1.04) / 1000) * 1000,
      source: 'Global Spot (gold-api.com + ExchangeRate-API)',
    },
    {
      brand: 'Galeri24',
      buyback_price: buybackEst,
      sell_price: Math.round((spotIdrPerGram * 1.03) / 1000) * 1000,
      source: 'Global Spot (gold-api.com + ExchangeRate-API)',
    },
  ];
}

async function fetchFromCustomUrl(externalUrl: string): Promise<ParsedBrandPrice[]> {
  const res = await fetchWithTimeout(externalUrl);
  const payload = (await res.json()) as Record<string, unknown>;
  const items: ParsedBrandPrice[] = [];

  for (const brand of ['Antam', 'UBS', 'Galeri24'] as const) {
    const entry = payload[brand] ?? payload[brand.toLowerCase()];
    if (typeof entry === 'number' && entry > 0) {
      items.push({
        brand,
        buyback_price: Math.round(entry),
        sell_price: null,
        source: 'Custom Gold API',
      });
    } else if (entry && typeof entry === 'object') {
      const obj = entry as Record<string, unknown>;
      const buyback = Number(obj.buyback_price ?? obj.buyback ?? obj.price);
      const sell = Number(obj.sell_price ?? obj.sell);
      if (buyback > 0) {
        items.push({
          brand,
          buyback_price: Math.round(buyback),
          sell_price: sell > 0 ? Math.round(sell) : null,
          source: 'Custom Gold API',
        });
      }
    }
  }

  if (items.length === 0) {
    throw new Error('Format payload GOLD_PRICE_API_URL tidak dikenali');
  }
  return items;
}

export async function fetchCachedGoldPrices(): Promise<{
  prices: GoldPriceRow[];
  fetched_at: string | null;
  is_stale: boolean;
}> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('gold_prices')
    .select('id, brand, buyback_price, sell_price, source, fetched_at')
    .order('brand', { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat harga emas: ${error.message}`);
  }

  const rows: GoldPriceRow[] = (data || []).map((row) => ({
    id: row.id,
    brand: row.brand,
    buyback_price: Number(row.buyback_price),
    sell_price: row.sell_price !== null ? Number(row.sell_price) : null,
    source: row.source,
    fetched_at: row.fetched_at,
  }));

  const latestFetchedAt =
    rows.length > 0
      ? rows.reduce(
          (latest, r) => (r.fetched_at > latest ? r.fetched_at : latest),
          rows[0].fetched_at
        )
      : null;

  return {
    prices: rows,
    fetched_at: latestFetchedAt,
    is_stale: isGoldPriceStale(latestFetchedAt),
  };
}

/**
 * Syncs live Indonesian gold buyback & sell prices with multi-tier resilience:
 * 1. Custom GOLD_PRICE_API_URL (if configured)
 * 2. Galeri 24 (PT Pegadaian) — exact 1g buyback & sell for Antam, UBS, Galeri24
 * 3. Sahabat Pegadaian API — official Pegadaian gold table + savings buyback
 * 4. Global Spot XAU/USD (gold-api.com) + Live USD/IDR (open.er-api.com)
 * 5. Cached fallback from Supabase `gold_prices` (price_source_status: "cached_fallback")
 */
export async function syncGoldPricesFromProvider(simulateFailure = false): Promise<GoldSyncResult> {
  const supabase = getSupabaseAdmin();
  const cached = await fetchCachedGoldPrices();
  const nowIso = new Date().toISOString();

  if (simulateFailure) {
    return {
      prices: cached.prices,
      price_source_status: 'cached_fallback',
      fetched_at: cached.fetched_at || nowIso,
      error_message:
        'Provider harga emas eksternal sedang tidak tersedia (503). Menggunakan harga cache terakhir.',
    };
  }

  const externalUrl = process.env.GOLD_PRICE_API_URL?.trim();
  const providers: Array<{ name: string; run: () => Promise<ParsedBrandPrice[]> }> = [
    ...(externalUrl ? [{ name: 'Custom API', run: () => fetchFromCustomUrl(externalUrl) }] : []),
    { name: 'Galeri 24 (PT Pegadaian)', run: fetchFromGaleri24 },
    { name: 'PT Pegadaian API', run: fetchFromPegadaianApi },
    { name: 'Global Spot XAU/IDR', run: fetchFromGlobalSpot },
  ];

  let syncedItems: ParsedBrandPrice[] | null = null;
  const errors: string[] = [];

  for (const provider of providers) {
    try {
      const items = await provider.run();
      if (items.length > 0) {
        syncedItems = items;
        break;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${provider.name}: ${msg}`);
      console.warn(`[GoldSync] Provider "${provider.name}" failed:`, msg);
    }
  }

  if (!syncedItems) {
    return {
      prices: cached.prices,
      price_source_status: 'cached_fallback',
      fetched_at: cached.fetched_at || nowIso,
      error_message: `Semua provider gagal (${errors.join('; ')}). Menggunakan harga cache terakhir.`,
    };
  }

  const upserts = syncedItems.map((item) => ({
    brand: item.brand,
    buyback_price: item.buyback_price,
    sell_price: item.sell_price,
    source: item.source,
    fetched_at: nowIso,
  }));

  const { error } = await supabase.from('gold_prices').upsert(upserts, { onConflict: 'brand' });
  if (error) {
    console.error('[GoldSync] Failed writing to gold_prices:', error);
    return {
      prices: cached.prices,
      price_source_status: 'cached_fallback',
      fetched_at: cached.fetched_at || nowIso,
      error_message: error.message,
    };
  }

  const refreshed = await fetchCachedGoldPrices();
  return {
    prices: refreshed.prices,
    price_source_status: 'live_synced',
    fetched_at: nowIso,
    source: syncedItems[0]?.source,
  };
}
