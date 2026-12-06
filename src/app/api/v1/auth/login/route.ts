import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import {
  issueSessionTokens,
  setAuthCookies,
  setAuthUserCache,
  verifyPassword,
  type AuthUser,
} from '@/lib/server/auth';
import { checkRateLimit, clearRateLimit, getClientIp, recordRateLimitHit } from '@/lib/server/rateLimit';
import { apiError, ok, validationError } from '@/lib/server/response';

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

const LOGIN_MAX_FAILS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;
    const ip = getClientIp(request);
    const rateKey = `login:${ip}:${email}`;

    const supabase = getSupabaseAdmin();
    const [limit, userRes] = await Promise.all([
      checkRateLimit(rateKey, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS),
      supabase
        .from('users')
        .select('id, full_name, email, password_hash, role, is_active, token_version, last_login_at')
        .eq('email', email)
        .maybeSingle(),
    ]);

    if (!limit.allowed) {
      return apiError(
        429,
        'TOO_MANY_ATTEMPTS',
        `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(limit.retryAfterSec / 60)} menit.`
      );
    }

    const { data: user, error } = userRes;

    if (error) {
      return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memeriksa akun.');
    }

    if (!user) {
      await recordRateLimitHit(rateKey, LOGIN_WINDOW_MS);
      return apiError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi tidak sesuai.');
    }

    const validPassword = await verifyPassword(password, user.password_hash);
    if (!validPassword) {
      await recordRateLimitHit(rateKey, LOGIN_WINDOW_MS);
      return apiError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi tidak sesuai.');
    }

    if (!user.is_active) {
      return apiError(
        403,
        'ACCOUNT_INACTIVE',
        'Akun Anda sedang dinonaktifkan oleh Admin'
      );
    }

    const nowIso = new Date().toISOString();
    const authUser: AuthUser = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
      token_version: user.token_version,
      last_login_at: nowIso,
    };

    const [, , tokens] = await Promise.all([
      limit.count > 0 ? clearRateLimit(rateKey) : Promise.resolve(),
      supabase.from('users').update({ last_login_at: nowIso }).eq('id', user.id),
      issueSessionTokens(authUser),
    ]);

    setAuthUserCache(authUser);
    const { accessToken, refreshToken } = tokens;

    const response = ok(
      {
        user: {
          id: authUser.id,
          full_name: authUser.full_name,
          email: authUser.email,
          role: authUser.role,
          is_active: authUser.is_active,
          last_login_at: authUser.last_login_at,
        },
        access_token: accessToken,
      },
      `Selamat datang di Celengan Kita, ${authUser.full_name}!`
    );

    setAuthCookies(response, accessToken, refreshToken);
    return response;
  } catch (err) {
    console.error('[POST /api/v1/auth/login]', err);
    return apiError(
      500,
      'INTERNAL_SERVER_ERROR',
      err instanceof Error ? err.message : 'Terjadi kesalahan saat login.'
    );
  }
}
