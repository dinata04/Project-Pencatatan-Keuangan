import type { AuthUser } from './auth';
import { getSupabaseAdmin } from './supabaseAdmin';
import { syncGoldPricesFromProvider } from './goldSync';

interface RawPocket {
  id: string;
  name: string;
  description: string | null;
  balance: number | string;
  target_amount: number | string | null;
  icon: string;
  color: string;
}

interface RawGoldAsset {
  id: string;
  brand: string;
  weight_gram: number | string;
  quantity: number | string;
  purchase_date: string;
  purchase_price: number | string | null;
  serial_number: string | null;
}

interface RawGoldPrice {
  brand: string;
  buyback_price: number | string;
  sell_price?: number | string | null;
  source?: string;
  fetched_at: string;
}

interface RawTransaction {
  id: string;
  pocket_id: string;
  user_id: string;
  type: string;
  category: string;
  amount: number | string;
  transaction_date: string;
  notes: string | null;
  receipt_url: string | null;
  receipt_name: string | null;
  reference_id: string | null;
}

interface RawUser {
  id: string;
  full_name: string;
  email?: string;
  role?: 'admin' | 'member';
  family_status?: string | null;
  is_active?: boolean;
  last_login_at?: string | null;
}

export interface RpcBootstrapPayload {
  pockets: RawPocket[];
  gold_assets: RawGoldAsset[];
  gold_prices: RawGoldPrice[];
  transactions: RawTransaction[];
  users: RawUser[];
}

export function formatBootstrapData(authUser: AuthUser, raw: RpcBootstrapPayload) {
  const isAdmin = authUser.role === 'admin';
  const rawPockets = Array.isArray(raw?.pockets) ? raw.pockets : [];
  const rawGolds = Array.isArray(raw?.gold_assets) ? raw.gold_assets : [];
  const rawPrices = Array.isArray(raw?.gold_prices) ? raw.gold_prices : [];
  const rawTx = Array.isArray(raw?.transactions) ? raw.transactions : [];
  const rawUsers = Array.isArray(raw?.users) ? raw.users : [];

  const prices = rawPrices.map((p) => ({
    brand: p.brand,
    buyback_price: Number(p.buyback_price),
    fetched_at: p.fetched_at,
  }));

  const goldFetchedAt: string | null =
    prices.length > 0
      ? prices.reduce((latest, p) => (p.fetched_at > latest ? p.fetched_at : latest), prices[0].fetched_at)
      : null;

  const pocketNameById = new Map(rawPockets.map((p) => [p.id, p.name]));
  const userNameById = new Map(rawUsers.map((u) => [u.id, u.full_name]));

  return {
    user: {
      id: authUser.id,
      full_name: authUser.full_name,
      email: authUser.email,
      role: authUser.role,
      family_status: authUser.family_status || 'Kepala Keluarga',
      is_active: authUser.is_active,
      last_login_at: authUser.last_login_at,
    },
    pockets: rawPockets.map((p) => ({
      ...p,
      balance: Number(p.balance),
      target_amount: p.target_amount !== null ? Number(p.target_amount) : null,
    })),
    gold_assets: rawGolds.map((g) => ({
      ...g,
      weight_gram: Number(g.weight_gram),
      quantity: Number(g.quantity),
      purchase_price: Number(g.purchase_price) || 0,
    })),
    gold_prices: prices,
    gold_fetched_at: goldFetchedAt,
    transactions: rawTx.map((t) => ({
      ...t,
      amount: Number(t.amount),
      pocket_name: pocketNameById.get(t.pocket_id) || 'Umum',
      user_name: userNameById.get(t.user_id) || 'Anggota',
    })),
    users: isAdmin
      ? rawUsers.map((u) => ({
          id: u.id,
          full_name: u.full_name,
          email: u.email || '',
          role: u.role === 'admin' ? ('admin' as const) : ('member' as const),
          family_status: u.family_status || 'Kepala Keluarga',
          is_active: u.is_active ?? true,
          last_login_at: u.last_login_at ?? null,
        }))
      : rawUsers.map((u) => ({
          id: u.id,
          full_name: u.full_name,
          email: '',
          role: 'member' as const,
          family_status: u.family_status || 'Kepala Keluarga',
          is_active: true,
          last_login_at: null,
        })),
  };
}

/**
 * Fetches the entire app bootstrap payload in 1 single Postgres RPC round-trip.
 */
export async function loadBootstrapData(authUser: AuthUser) {
  const supabase = getSupabaseAdmin();
  const isAdmin = authUser.role === 'admin';

  const { data, error } = await supabase.rpc('rpc_get_bootstrap', {
    p_is_admin: isAdmin,
  });

  if (error || !data) {
    throw new Error(error?.message || 'Gagal memuat data bootstrap.');
  }

  const formatted = formatBootstrapData(authUser, data as RpcBootstrapPayload);

  // Only trigger live provider sync if cache is completely empty
  if (formatted.gold_prices.length === 0) {
    try {
      const synced = await syncGoldPricesFromProvider(false);
      formatted.gold_prices = synced.prices.map((p) => ({
        brand: p.brand,
        buyback_price: Number(p.buyback_price),
        fetched_at: p.fetched_at,
      }));
      formatted.gold_fetched_at = synced.fetched_at;
    } catch {
      // Keep empty fallback rather than failing bootstrap
    }
  }

  return formatted;
}
