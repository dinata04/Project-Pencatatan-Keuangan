import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { loadBootstrapData } from '@/lib/server/bootstrapData';
import { apiError, ok } from '@/lib/server/response';

/**
 * Single-request bootstrap endpoint backed by 1 single Postgres RPC (rpc_get_bootstrap).
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const payload = await loadBootstrapData(auth.user);
    return ok(payload, 'Data aplikasi berhasil dimuat.');
  } catch (err) {
    console.error('[GET /api/v1/bootstrap]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memuat data aplikasi.');
  }
}
