import { NextRequest } from 'next/server';
import { syncGoldPricesFromProvider } from '@/lib/server/goldSync';
import { apiError, ok } from '@/lib/server/response';

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return apiError(401, 'UNAUTHORIZED', 'Cron secret tidak valid.');
    }
  }

  try {
    const result = await syncGoldPricesFromProvider(false);
    return ok(result, 'Sinkronisasi cron harga emas selesai.');
  } catch (err) {
    console.error('[GET /api/v1/cron/sync-gold-prices]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal menjalankan cron sinkronisasi harga emas.');
  }
}
