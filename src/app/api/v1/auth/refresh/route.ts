import { NextRequest } from 'next/server';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import {
  awaitPendingRefreshInsert,
  clearAuthCookies,
  extractRefreshToken,
  hashTokenSha256,
  setAuthCookies,
  setAuthUserCache,
  signAccessToken,
  signRefreshToken,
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

    const placeholderUser: AuthUser = {
      id: claims.sub,
      full_name: '',
      email: '',
      role: claims.role,
      is_active: true,
      token_version: claims.tv,
      last_login_at: null,
    };

    const oldTokenHash = hashTokenSha256(rawToken);
    await awaitPendingRefreshInsert(oldTokenHash);

    const { token: nextRefreshToken, expiresAt } = await signRefreshToken(placeholderUser);
    const supabase = getSupabaseAdmin();

    // Single atomic DB round-trip: validate old token + user status + revoke old + insert new
    const { data: userRow, error } = await supabase.rpc('rpc_rotate_refresh_token', {
      p_old_token_hash: oldTokenHash,
      p_user_id: claims.sub,
      p_expected_tv: claims.tv,
      p_new_token_hash: hashTokenSha256(nextRefreshToken),
      p_new_expires_at: expiresAt.toISOString(),
    });

    if (error || !userRow) {
      const raw = error?.message || '';
      const [code, msg] = raw.split('|');
      const status = code === 'ACCOUNT_INACTIVE' ? 403 : 401;
      const res = apiError(
        status,
        code || 'REFRESH_TOKEN_REVOKED',
        msg || 'Sesi telah berakhir. Silakan login kembali.'
      );
      clearAuthCookies(res);
      return res;
    }

    const authUser = userRow as AuthUser;
    setAuthUserCache(authUser);
    const accessToken = await signAccessToken(authUser);

    const response = ok(
      {
        access_token: accessToken,
        user: {
          id: authUser.id,
          full_name: authUser.full_name,
          email: authUser.email,
          role: authUser.role,
          is_active: authUser.is_active,
          last_login_at: authUser.last_login_at,
        },
      },
      'Token berhasil diperbarui.'
    );
    setAuthCookies(response, accessToken, nextRefreshToken);
    return response;
  } catch (err) {
    console.error('[POST /api/v1/auth/refresh]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memperbarui sesi.');
  }
}
