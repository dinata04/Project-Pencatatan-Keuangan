import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { buildMonthlyReport } from '@/lib/server/reportBuilder';
import { generateMonthlyReportPdf } from '@/lib/server/pdfReport';
import { apiError } from '@/lib/server/response';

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
    const pdfBytes = await generateMonthlyReportPdf(report);
    const filename = `Laporan_Celengan_Kita_${report.period}.pdf`;

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[GET /api/v1/reports/monthly/pdf]', err);
    return apiError(500, 'PDF_GENERATION_FAILED', 'Gagal membuat file PDF laporan bulanan.');
  }
}
