import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { checkRateLimit, recordRateLimitHit } from '@/lib/server/rateLimit';
import { syncGoldPricesFromProvider } from '@/lib/server/goldSync';
import { apiError, ok } from '@/lib/server/response';

const SYNC_RATE_KEY = 'gold_sync:family';
const SYNC_WINDOW_MS = 5 * 60 * 1000;

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const limit = await checkRateLimit(SYNC_RATE_KEY, 1, SYNC_WINDOW_MS);
    if (!limit.allowed) {
      return apiError(
        429,
        'RATE_LIMIT_EXCEEDED',
        `Sinkronisasi harga emas hanya dapat dilakukan 1 kali setiap 5 menit. Coba lagi dalam ${limit.retryAfterSec} detik.`
      );
    }

    const body = (await request.json().catch(() => ({}))) as { simulate_outage?: boolean };
    const result = await syncGoldPricesFromProvider(Boolean(body?.simulate_outage));

    await recordRateLimitHit(SYNC_RATE_KEY, SYNC_WINDOW_MS);

    return ok(
      {
        prices: result.prices,
        fetched_at: result.fetched_at,
        price_source_status: result.price_source_status,
      },
      result.price_source_status === 'cached_fallback'
        ? 'API harga emas sedang gangguan. Menampilkan harga cache terakhir.'
        : 'Harga buyback emas live berhasil diperbarui!'
    );
  } catch (err) {
    console.error('[POST /api/v1/gold/prices/sync]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal menyinkronkan harga emas.');
  }
}
