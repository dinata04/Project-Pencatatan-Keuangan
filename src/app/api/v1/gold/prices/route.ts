import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { fetchCachedGoldPrices } from '@/lib/server/goldSync';
import { apiError, ok } from '@/lib/server/response';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const cached = await fetchCachedGoldPrices();
    return ok(
      {
        prices: cached.prices,
        fetched_at: cached.fetched_at,
        is_stale: cached.is_stale,
        price_source_status: cached.is_stale ? 'cached_fallback' : 'live_synced',
      },
      'Harga emas terbaru berhasil dimuat.'
    );
  } catch (err) {
    console.error('[GET /api/v1/gold/prices]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memuat harga emas.');
  }
}
