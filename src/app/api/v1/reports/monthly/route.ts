import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { buildMonthlyReport } from '@/lib/server/reportBuilder';
import { apiError, ok } from '@/lib/server/response';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const now = new Date();
    const month = Math.min(12, Math.max(1, Number(searchParams.get('month')) || now.getMonth() + 1));
    const year = Math.min(2100, Math.max(2000, Number(searchParams.get('year')) || now.getFullYear()));
    const pocketId = searchParams.get('pocket_id');
    const userId = searchParams.get('user_id');

    const report = await buildMonthlyReport({ month, year, pocketId, userId });
    return ok(report, 'Laporan bulanan berhasil dimuat.');
  } catch (err) {
    console.error('[GET /api/v1/reports/monthly]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal menyusun laporan bulanan.');
  }
}
