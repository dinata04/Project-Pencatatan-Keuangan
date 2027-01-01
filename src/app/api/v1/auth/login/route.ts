import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import {
  createSignedTokenPair,
  hashPassword,
  needsPasswordRehash,
  persistRefreshTokenInBackground,
  setAuthCookies,
  setAuthUserCache,
  verifyPassword,
  type AuthUser,
} from '@/lib/server/auth';
import { formatBootstrapData, type RpcBootstrapPayload } from '@/lib/server/bootstrapData';
import {
  checkMemoryRateLimit,
  clearRateLimit,
  getClientIp,
  recordRateLimitHit,
} from '@/lib/server/rateLimit';
import { apiError, ok, validationError } from '@/lib/server/response';

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

const LOGIN_MAX_FAILS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

interface LoginLookupResult {
  rate_limit: { count: number; window_start: string } | null;
  user: (AuthUser & { password_hash: string }) | null;
  bootstrap: RpcBootstrapPayload | null;
}

/**
 * Lightweight warmup endpoint called while user is on /login:
 * pre-compiles this route in dev and warms the TLS/HTTP2 socket to Supabase
 * so clicking "Masuk" hits a warm connection (~200-400ms instead of ~850ms cold start).
 */
export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    // Pre-warms Next.js route bundle, TLS keep-alive socket, PostgREST, and Postgres pooler
    await supabase.from('gold_prices').select('brand').limit(1);
  } catch {
    // Ignore warmup failures
  }

  return ok({ warmed: true }, 'OK');
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;
    const ip = getClientIp(request);
    const rateKey = `login:${ip}:${email}`;

    // 1. Instant 0ms memory rate-limit guard
    const memLimit = checkMemoryRateLimit(rateKey, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS);
    if (!memLimit.allowed) {
      return apiError(
        429,
        'TOO_MANY_ATTEMPTS',
        `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(memLimit.retryAfterSec / 60)} menit.`
      );
    }

    // 2. SINGLE DB round-trip: fetches rate_limit + user + full bootstrap payload together
    const supabase = getSupabaseAdmin();
    const { data: lookupData, error } = await supabase.rpc('rpc_login_lookup', {
      p_email: email,
      p_rate_key: rateKey,
    });

    if (error || !lookupData) {
      return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memeriksa akun.');
    }

    const lookup = lookupData as LoginLookupResult;

    // Check persistent DB rate-limit returned by the same RPC
    let dbRateCount = 0;
    if (lookup.rate_limit) {
      const elapsed = Date.now() - new Date(lookup.rate_limit.window_start).getTime();
      if (elapsed < LOGIN_WINDOW_MS) {
        dbRateCount = Number(lookup.rate_limit.count) || 0;
        if (dbRateCount >= LOGIN_MAX_FAILS) {
          const retryAfterSec = Math.max(1, Math.ceil((LOGIN_WINDOW_MS - elapsed) / 1000));
          return apiError(
            429,
            'TOO_MANY_ATTEMPTS',
            `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(retryAfterSec / 60)} menit.`
          );
        }
      }
    }

    const user = lookup.user;
    if (!user) {
      void recordRateLimitHit(rateKey, LOGIN_WINDOW_MS);
      return apiError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi tidak sesuai.');
    }

    // 3. Fast native OpenSSL scrypt (~60ms) or one-time legacy bcrypt verification
    const validPassword = await verifyPassword(password, user.password_hash);
    if (!validPassword) {
      void recordRateLimitHit(rateKey, LOGIN_WINDOW_MS);
      return apiError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi tidak sesuai.');
    }

    if (!user.is_active) {
      return apiError(403, 'ACCOUNT_INACTIVE', 'Akun Anda sedang dinonaktifkan oleh Admin');
    }

    const nowIso = new Date().toISOString();
    const authUser: AuthUser = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      family_status: user.family_status || 'Kepala Keluarga',
      is_active: user.is_active,
      token_version: user.token_version,
      last_login_at: nowIso,
    };

    // 4. Local HS256 JWT signing (< 1ms CPU, 0 DB round-trips!)
    const { accessToken, refreshToken, expiresAt } = await createSignedTokenPair(authUser);
    setAuthUserCache(authUser);

    const bootstrap = lookup.bootstrap ? formatBootstrapData(authUser, lookup.bootstrap) : undefined;

    // 5. Persist refresh token + last_login_at + transparent scrypt upgrade non-blocking in background
    persistRefreshTokenInBackground(authUser.id, refreshToken, expiresAt);

    const shouldUpgradeHash = needsPasswordRehash(user.password_hash);
    void (async () => {
      try {
        const userUpdates: Record<string, string> = { last_login_at: nowIso };
        if (shouldUpgradeHash) {
          userUpdates.password_hash = await hashPassword(password);
        }
        await Promise.all([
          dbRateCount > 0 || memLimit.count > 0 ? clearRateLimit(rateKey) : Promise.resolve(),
          supabase.from('users').update(userUpdates).eq('id', user.id),
        ]);
      } catch (bgErr) {
        console.warn('[POST /api/v1/auth/login] background update failed:', bgErr);
      }
    })();

    const response = ok(
      {
        user: {
          id: authUser.id,
          full_name: authUser.full_name,
          email: authUser.email,
          role: authUser.role,
          family_status: authUser.family_status || 'Kepala Keluarga',
          is_active: authUser.is_active,
          last_login_at: authUser.last_login_at,
        },
        access_token: accessToken,
        bootstrap,
      },
      `Selamat datang di Celengan Kita, ${authUser.full_name}!`
    );

    setAuthCookies(response, accessToken, refreshToken);
    response.headers.set('X-Response-Time', `${Date.now() - startedAt}ms`);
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
