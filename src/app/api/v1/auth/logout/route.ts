import { NextRequest } from 'next/server';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import {
  awaitPendingRefreshInsert,
  clearAuthCookies,
  extractRefreshToken,
  hashTokenSha256,
} from '@/lib/server/auth';
import { ok } from '@/lib/server/response';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { refresh_token?: string };
    const rawToken = extractRefreshToken(request, body?.refresh_token);

    if (rawToken) {
      const tokenHash = hashTokenSha256(rawToken);
      await awaitPendingRefreshInsert(tokenHash);
      const supabase = getSupabaseAdmin();
      await supabase
        .from('refresh_tokens')
        .update({ revoked_at: new Date().toISOString() })
        .eq('token_hash', tokenHash)
        .is('revoked_at', null);
    }
  } catch (err) {
    console.error('[POST /api/v1/auth/logout]', err);
  }

  const response = ok(null, 'Anda telah keluar dari Celengan Kita.');
  clearAuthCookies(response);
  return response;
}
