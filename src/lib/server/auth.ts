import crypto from 'crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from './supabaseAdmin';
import { apiError } from './response';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

function scryptAsync(
  password: string,
  salt: string,
  keylen: number,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export const ACCESS_COOKIE_NAME = 'ck_access_token';
export const REFRESH_COOKIE_NAME = 'ck_refresh_token';

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const AUTH_CACHE_TTL_MS = 120 * 1000; // 2 min TTL shared via globalThis with instant invalidation on user mutation

const globalForAuth = globalThis as typeof globalThis & {
  __ckAuthUserCache?: Map<string, { user: AuthUser; expiresAt: number }>;
  __ckPendingRefreshInserts?: Map<string, Promise<void>>;
};

const authUserCache =
  globalForAuth.__ckAuthUserCache ||
  (globalForAuth.__ckAuthUserCache = new Map<string, { user: AuthUser; expiresAt: number }>());

const pendingRefreshInserts =
  globalForAuth.__ckPendingRefreshInserts ||
  (globalForAuth.__ckPendingRefreshInserts = new Map<string, Promise<void>>());

export function setAuthUserCache(user: AuthUser) {
  authUserCache.set(user.id, {
    user,
    expiresAt: Date.now() + AUTH_CACHE_TTL_MS,
  });
}

export function invalidateAuthUserCache(userId?: string) {
  if (userId) {
    authUserCache.delete(userId);
  } else {
    authUserCache.clear();
  }
}

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  role: 'admin' | 'member';
  family_status?: string | null;
  is_active: boolean;
  token_version: number;
  last_login_at: string | null;
}

interface TokenClaims {
  sub: string;
  role: 'admin' | 'member';
  tv: number;
  type: 'access' | 'refresh';
}

function getAccessSecret(): Uint8Array {
  const secret =
    process.env.JWT_ACCESS_SECRET ||
    'celengan_kita_dev_access_secret_change_in_production_2026';
  return new TextEncoder().encode(secret);
}

function getRefreshSecret(): Uint8Array {
  const secret =
    process.env.JWT_REFRESH_SECRET ||
    'celengan_kita_dev_refresh_secret_change_in_production_2026';
  return new TextEncoder().encode(secret);
}

export function hashTokenSha256(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function needsPasswordRehash(hash: string): boolean {
  return !hash.startsWith(`scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$`);
}

/**
 * Hashes password using native OpenSSL crypto.scrypt (~60ms off-main-thread vs ~425ms pure-JS bcryptjs).
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString('hex')}`;
}

/**
 * Verifies both native scrypt hashes (~60ms) and legacy bcrypt hashes seamlessly.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (hash.startsWith('scrypt$')) {
    const parts = hash.split('$');
    if (parts.length !== 6) return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const storedHex = parts[5];
    if (!N || !r || !p || !salt || !storedHex) return false;

    const storedBuf = Buffer.from(storedHex, 'hex');
    const derived = await scryptAsync(password, salt, storedBuf.length, { N, r, p });
    return derived.length === storedBuf.length && crypto.timingSafeEqual(derived, storedBuf);
  }

  const { default: bcrypt } = await import('bcryptjs');
  return bcrypt.compare(password, hash);
}

export async function signAccessToken(user: AuthUser): Promise<string> {
  return new SignJWT({
    role: user.role,
    tv: user.token_version,
    type: 'access',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(getAccessSecret());
}

export async function signRefreshToken(user: AuthUser): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + REFRESH_TTL_SECONDS * 1000);
  const token = await new SignJWT({
    role: user.role,
    tv: user.token_version,
    type: 'refresh',
    jti: crypto.randomUUID(),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TTL_SECONDS}s`)
    .sign(getRefreshSecret());

  return { token, expiresAt };
}

export async function verifyAccessToken(token: string): Promise<TokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getAccessSecret());
    if (payload.type !== 'access' || typeof payload.sub !== 'string') return null;
    return {
      sub: payload.sub,
      role: payload.role === 'admin' ? 'admin' : 'member',
      tv: Number(payload.tv) || 0,
      type: 'access',
    };
  } catch {
    return null;
  }
}

export async function verifyRefreshToken(token: string): Promise<TokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getRefreshSecret());
    if (payload.type !== 'refresh' || typeof payload.sub !== 'string') return null;
    return {
      sub: payload.sub,
      role: payload.role === 'admin' ? 'admin' : 'member',
      tv: Number(payload.tv) || 0,
      type: 'refresh',
    };
  } catch {
    return null;
  }
}

export function setAuthCookies(
  response: NextResponse,
  accessToken: string,
  refreshToken: string
) {
  const isProd = process.env.NODE_ENV === 'production';

  response.cookies.set(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: ACCESS_TTL_SECONDS,
  });

  response.cookies.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: REFRESH_TTL_SECONDS,
  });
}

export function clearAuthCookies(response: NextResponse) {
  const isProd = process.env.NODE_ENV === 'production';
  response.cookies.set(ACCESS_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  response.cookies.set(REFRESH_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export function extractAccessToken(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return request.cookies.get(ACCESS_COOKIE_NAME)?.value || null;
}

export function extractRefreshToken(request: NextRequest, bodyToken?: string): string | null {
  if (bodyToken && bodyToken.trim()) return bodyToken.trim();
  return request.cookies.get(REFRESH_COOKIE_NAME)?.value || null;
}

export async function createSignedTokenPair(user: AuthUser) {
  const [accessToken, refreshPair] = await Promise.all([
    signAccessToken(user),
    signRefreshToken(user),
  ]);
  return {
    accessToken,
    refreshToken: refreshPair.token,
    expiresAt: refreshPair.expiresAt,
  };
}

export function persistRefreshTokenInBackground(
  userId: string,
  refreshToken: string,
  expiresAt: Date
): void {
  const tokenHash = hashTokenSha256(refreshToken);
  const supabase = getSupabaseAdmin();

  const insertPromise = (async () => {
    try {
      const { error } = await supabase.from('refresh_tokens').insert({
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt.toISOString(),
      });
      if (error) {
        console.error('[persistRefreshTokenInBackground]', error.message);
      }
    } finally {
      pendingRefreshInserts.delete(tokenHash);
    }
  })();

  pendingRefreshInserts.set(tokenHash, insertPromise);
  void insertPromise.catch(() => {});
}

export async function awaitPendingRefreshInsert(tokenHash: string): Promise<void> {
  const pending = pendingRefreshInserts.get(tokenHash);
  if (pending) {
    await pending;
  }
}

export async function issueSessionTokens(user: AuthUser) {
  const supabase = getSupabaseAdmin();
  const { accessToken, refreshToken, expiresAt } = await createSignedTokenPair(user);

  const { error } = await supabase.from('refresh_tokens').insert({
    user_id: user.id,
    token_hash: hashTokenSha256(refreshToken),
    expires_at: expiresAt.toISOString(),
  });

  if (error) {
    throw new Error(`Gagal menyimpan refresh token: ${error.message}`);
  }

  return { accessToken, refreshToken, expiresAt };
}

export type AuthCheckResult =
  | { ok: true; user: AuthUser }
  | { ok: false; response: NextResponse };

/**
 * Validates JWT (Bearer or HttpOnly cookie) AND checks live user status + token_version in DB.
 * Guarantees deactivated users or reset-password sessions are rejected immediately.
 */
export async function requireAuth(request: NextRequest): Promise<AuthCheckResult> {
  const token = extractAccessToken(request);
  if (!token) {
    return {
      ok: false,
      response: apiError(401, 'UNAUTHORIZED', 'Sesi login tidak ditemukan. Silakan masuk kembali.'),
    };
  }

  const claims = await verifyAccessToken(token);
  if (!claims) {
    return {
      ok: false,
      response: apiError(401, 'INVALID_TOKEN', 'Token autentikasi tidak valid atau telah kedaluwarsa.'),
    };
  }

  const cached = authUserCache.get(claims.sub);
  if (cached && cached.expiresAt > Date.now()) {
    const cachedUser = cached.user;
    if (!cachedUser.is_active) {
      return {
        ok: false,
        response: apiError(403, 'ACCOUNT_INACTIVE', 'Akun Anda sedang dinonaktifkan oleh Admin.'),
      };
    }
    if (cachedUser.token_version !== claims.tv) {
      return {
        ok: false,
        response: apiError(401, 'SESSION_REVOKED', 'Sesi Anda telah dicabut. Silakan masuk kembali.'),
      };
    }
    return { ok: true, user: cachedUser };
  }

  const supabase = getSupabaseAdmin();
  const { data: user, error } = await supabase
    .from('users')
    .select('id, full_name, email, role, family_status, is_active, token_version, last_login_at')
    .eq('id', claims.sub)
    .maybeSingle();

  if (error || !user) {
    authUserCache.delete(claims.sub);
    return {
      ok: false,
      response: apiError(401, 'UNAUTHORIZED', 'Akun tidak ditemukan.'),
    };
  }

  const typedUser = user as AuthUser;
  setAuthUserCache(typedUser);

  if (!typedUser.is_active) {
    return {
      ok: false,
      response: apiError(403, 'ACCOUNT_INACTIVE', 'Akun Anda sedang dinonaktifkan oleh Admin.'),
    };
  }

  if (typedUser.token_version !== claims.tv) {
    return {
      ok: false,
      response: apiError(401, 'SESSION_REVOKED', 'Sesi Anda telah dicabut. Silakan masuk kembali.'),
    };
  }

  return { ok: true, user: typedUser };
}

export async function requireAdmin(request: NextRequest): Promise<AuthCheckResult> {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth;

  if (auth.user.role !== 'admin') {
    return {
      ok: false,
      response: apiError(403, 'FORBIDDEN', 'Akses ditolak. Fitur ini hanya untuk Admin.'),
    };
  }

  return auth;
}
