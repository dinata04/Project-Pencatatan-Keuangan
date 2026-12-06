import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin, requireAuth } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { fetchCachedGoldPrices, syncGoldPricesFromProvider } from '@/lib/server/goldSync';
import { apiError, created, mapRpcError, ok, sanitizeText, validationError } from '@/lib/server/response';

const createGoldSchema = z.object({
  brand: z.string().trim().min(1, 'Merk emas wajib diisi').max(50),
  weight_gram: z.coerce.number().positive('Berat emas harus lebih dari 0'),
  quantity: z.coerce.number().int().positive('Jumlah keping minimal 1').default(1),
  purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  purchase_price: z.coerce.number().int().min(0).nullable().optional(),
  serial_number: z.string().max(100).optional().nullable(),
});

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const supabase = getSupabaseAdmin();
    const [assetsRes, pricesRes] = await Promise.all([
      supabase
        .from('gold_assets')
        .select('id, brand, weight_gram, quantity, purchase_date, purchase_price, serial_number, created_by, created_at, updated_at')
        .order('purchase_date', { ascending: false })
        .order('created_at', { ascending: false }),
      fetchCachedGoldPrices(),
    ]);

    if (assetsRes.error) return mapRpcError(assetsRes.error);

    const activePrices =
      pricesRes.prices.length > 0
        ? pricesRes
        : await syncGoldPricesFromProvider(false).then((synced) => ({
            prices: synced.prices,
            fetched_at: synced.fetched_at,
            is_stale: synced.price_source_status === 'cached_fallback',
          }));

    const priceByBrand = new Map(activePrices.prices.map((p) => [p.brand, p.buyback_price]));

    let totalWeightGram = 0;
    let totalCurrentValue = 0;
    let totalPurchaseCost = 0;

    const items = (assetsRes.data || []).map((g) => {
      const weightGram = Number(g.weight_gram);
      const quantity = Number(g.quantity);
      const totalGrams = Number((weightGram * quantity).toFixed(3));
      const buybackPrice = priceByBrand.get(g.brand) || 0;
      const currentValue = Math.round(totalGrams * buybackPrice);
      const purchasePrice = g.purchase_price !== null ? Number(g.purchase_price) : 0;
      const profitLoss = purchasePrice > 0 ? currentValue - purchasePrice : 0;
      const profitLossPercent =
        purchasePrice > 0 ? Number(((profitLoss / purchasePrice) * 100).toFixed(1)) : 0;

      totalWeightGram += totalGrams;
      totalCurrentValue += currentValue;
      totalPurchaseCost += purchasePrice;

      return {
        id: g.id,
        brand: g.brand,
        weight_gram: weightGram,
        quantity,
        total_weight_gram: totalGrams,
        purchase_date: g.purchase_date,
        purchase_price: purchasePrice,
        serial_number: g.serial_number,
        buyback_price_per_gram: buybackPrice,
        current_value: currentValue,
        profit_loss: profitLoss,
        profit_loss_percent: profitLossPercent,
        created_by: g.created_by,
        created_at: g.created_at,
      };
    });

    const totalProfitLoss = totalCurrentValue - totalPurchaseCost;
    const totalProfitLossPercent =
      totalPurchaseCost > 0
        ? Number(((totalProfitLoss / totalPurchaseCost) * 100).toFixed(1))
        : 0;

    return ok(
      {
        items,
        summary: {
          total_weight_gram: Number(totalWeightGram.toFixed(3)),
          total_current_value: totalCurrentValue,
          total_purchase_cost: totalPurchaseCost,
          profit_loss: totalProfitLoss,
          profit_loss_percent: totalProfitLossPercent,
          item_count: items.length,
        },
        prices: activePrices.prices,
        fetched_at: activePrices.fetched_at,
        is_stale: activePrices.is_stale,
      },
      'Portofolio aset emas berhasil dimuat.'
    );
  } catch (err) {
    console.error('[GET /api/v1/gold/assets]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memuat data aset emas.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = createGoldSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('gold_assets')
      .insert({
        brand: sanitizeText(parsed.data.brand),
        weight_gram: Number(parsed.data.weight_gram.toFixed(3)),
        quantity: parsed.data.quantity,
        purchase_date: parsed.data.purchase_date,
        purchase_price: parsed.data.purchase_price ?? 0,
        serial_number: parsed.data.serial_number ? sanitizeText(parsed.data.serial_number) : null,
        created_by: auth.user.id,
      })
      .select('id, brand, weight_gram, quantity, purchase_date, purchase_price, serial_number, created_by, created_at')
      .single();

    if (error) return mapRpcError(error);

    return created(
      {
        ...data,
        weight_gram: Number(data.weight_gram),
        purchase_price: Number(data.purchase_price) || 0,
      },
      'Aset emas baru berhasil ditambahkan.'
    );
  } catch (err) {
    console.error('[POST /api/v1/gold/assets]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal menambahkan aset emas.');
  }
}
