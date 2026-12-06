import { NextRequest } from 'next/server';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import {
  clearAuthCookies,
  extractRefreshToken,
  hashTokenSha256,
  issueSessionTokens,
  setAuthCookies,
  verifyRefreshToken,
  type AuthUser,
} from '@/lib/server/auth';
import { apiError, ok } from '@/lib/server/response';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { refresh_token?: string };
    const rawToken = extractRefreshToken(request, body?.refresh_token);

    if (!rawToken) {
      return apiError(401, 'MISSING_REFRESH_TOKEN', 'Refresh token tidak ditemukan.');
    }

    const claims = await verifyRefreshToken(rawToken);
    if (!claims) {
      const res = apiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token tidak valid atau kedaluwarsa.');
      clearAuthCookies(res);
      return res;
    }

    const supabase = getSupabaseAdmin();
    const tokenHash = hashTokenSha256(rawToken);

    const { data: storedToken } = await supabase
      .from('refresh_tokens')
      .select('id, user_id, expires_at, revoked_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (
      !storedToken ||
      storedToken.revoked_at !== null ||
      new Date(storedToken.expires_at).getTime() <= Date.now()
    ) {
      const res = apiError(401, 'REFRESH_TOKEN_REVOKED', 'Sesi telah berakhir. Silakan login kembali.');
      clearAuthCookies(res);
      return res;
    }

    const { data: user } = await supabase
      .from('users')
      .select('id, full_name, email, role, is_active, token_version, last_login_at')
      .eq('id', claims.sub)
      .maybeSingle();

    if (!user) {
      const res = apiError(401, 'UNAUTHORIZED', 'Akun tidak ditemukan.');
      clearAuthCookies(res);
      return res;
    }

    if (!user.is_active) {
      const res = apiError(403, 'ACCOUNT_INACTIVE', 'Akun Anda sedang dinonaktifkan oleh Admin');
      clearAuthCookies(res);
      return res;
    }

    if (user.token_version !== claims.tv) {
      const res = apiError(401, 'SESSION_REVOKED', 'Sesi telah dicabut. Silakan login kembali.');
      clearAuthCookies(res);
      return res;
    }

    await supabase
      .from('refresh_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', storedToken.id);

    const { accessToken, refreshToken } = await issueSessionTokens(user as AuthUser);

    const response = ok(
      {
        access_token: accessToken,
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          role: user.role,
          is_active: user.is_active,
          last_login_at: user.last_login_at,
        },
      },
      'Token berhasil diperbarui.'
    );
    setAuthCookies(response, accessToken, refreshToken);
    return response;
  } catch (err) {
    console.error('[POST /api/v1/auth/refresh]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memperbarui sesi.');
  }
}
