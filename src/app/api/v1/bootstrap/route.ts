import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { fetchCachedGoldPrices, syncGoldPricesFromProvider } from '@/lib/server/goldSync';
import { apiError, ok } from '@/lib/server/response';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const supabase = getSupabaseAdmin();
    const isAdmin = auth.user.role === 'admin';

    const [pocketsRes, goldsRes, pricesRes, txRes, usersRes] = await Promise.all([
      supabase
        .from('saving_pockets')
        .select('id, name, description, balance, target_amount, icon, color')
        .eq('is_archived', false)
        .order('created_at', { ascending: true }),
      supabase
        .from('gold_assets')
        .select('id, brand, weight_gram, quantity, purchase_date, purchase_price, serial_number')
        .order('purchase_date', { ascending: false })
        .order('created_at', { ascending: false }),
      fetchCachedGoldPrices(),
      supabase
        .from('transactions')
        .select(
          'id, pocket_id, user_id, type, category, amount, transaction_date, notes, receipt_url, receipt_name, reference_id'
        )
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(200),
      isAdmin
        ? supabase
            .from('users')
            .select('id, full_name, email, role, is_active, last_login_at')
            .order('created_at', { ascending: true })
        : supabase.from('users').select('id, full_name'),
    ]);

    if (pocketsRes.error) throw new Error(pocketsRes.error.message);
    if (goldsRes.error) throw new Error(goldsRes.error.message);
    if (txRes.error) throw new Error(txRes.error.message);
    if (usersRes.error) throw new Error(usersRes.error.message);

    const activePrices =
      pricesRes.prices.length > 0
        ? pricesRes
        : await syncGoldPricesFromProvider(false).then((synced) => ({
            prices: synced.prices,
            fetched_at: synced.fetched_at,
            is_stale: synced.price_source_status === 'cached_fallback',
          }));

    const pocketNameById = new Map((pocketsRes.data || []).map((p) => [p.id, p.name]));
    const userNameById = new Map((usersRes.data || []).map((u) => [u.id, u.full_name]));

    return ok(
      {
        user: {
          id: auth.user.id,
          full_name: auth.user.full_name,
          email: auth.user.email,
          role: auth.user.role,
          is_active: auth.user.is_active,
          last_login_at: auth.user.last_login_at,
        },
        pockets: (pocketsRes.data || []).map((p) => ({
          ...p,
          balance: Number(p.balance),
          target_amount: p.target_amount !== null ? Number(p.target_amount) : null,
        })),
        gold_assets: (goldsRes.data || []).map((g) => ({
          ...g,
          weight_gram: Number(g.weight_gram),
          quantity: Number(g.quantity),
          purchase_price: Number(g.purchase_price) || 0,
        })),
        gold_prices: activePrices.prices,
        gold_fetched_at: activePrices.fetched_at,
        transactions: (txRes.data || []).map((t) => ({
          ...t,
          amount: Number(t.amount),
          pocket_name: pocketNameById.get(t.pocket_id) || 'Umum',
          user_name: userNameById.get(t.user_id) || 'Anggota',
        })),
        users: isAdmin
          ? usersRes.data || []
          : (usersRes.data || []).map((u) => ({
              id: u.id,
              full_name: u.full_name,
              email: '',
              role: 'member' as const,
              is_active: true,
              last_login_at: null,
            })),
      },
      'Data aplikasi berhasil dimuat.'
    );
  } catch (err) {
    console.error('[GET /api/v1/bootstrap]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memuat data aplikasi.');
  }
}
