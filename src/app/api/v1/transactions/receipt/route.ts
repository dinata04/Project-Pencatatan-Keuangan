import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError } from '@/lib/server/response';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const path = searchParams.get('path')?.trim();

  if (!path || path.includes('..')) {
    return apiError(400, 'INVALID_PATH', 'Path bukti transaksi tidak valid.');
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 300);

  if (error || !data?.signedUrl) {
    return apiError(404, 'NOT_FOUND', 'Bukti transaksi tidak ditemukan.');
  }

  return NextResponse.redirect(data.signedUrl);
}
