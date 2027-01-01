import type { NextRequest } from 'next/server';
import { getSupabaseAdmin } from './supabaseAdmin';

interface MemoryRateEntry {
  count: number;
  windowStart: number;
  syncedAt: number;
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __ckRateLimitCache?: Map<string, MemoryRateEntry>;
};

const rateLimitCache =
  globalForRateLimit.__ckRateLimitCache ||
  (globalForRateLimit.__ckRateLimitCache = new Map<string, MemoryRateEntry>());

export function getClientIp(request: NextRequest): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') || 'unknown';
}

/**
 * Fast in-memory check for hot login keys; falls back to Supabase if persistent key is needed.
 */
export function checkMemoryRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number; count: number } {
  const now = Date.now();
  const entry = rateLimitCache.get(key);
  if (!entry || now - entry.windowStart >= windowMs) {
    if (entry) rateLimitCache.delete(key);
    return { allowed: true, retryAfterSec: 0, count: 0 };
  }
  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - entry.windowStart)) / 1000)),
      count: entry.count,
    };
  }
  return { allowed: true, retryAfterSec: 0, count: entry.count };
}

export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number; count: number }> {
  const now = Date.now();
  const cached = rateLimitCache.get(key);
  if (cached && now - cached.syncedAt < 60_000) {
    return checkMemoryRateLimit(key, maxRequests, windowMs);
  }

  const supabase = getSupabaseAdmin();

  const { data } = await supabase
    .from('rate_limits')
    .select('key, count, window_start')
    .eq('key', key)
    .maybeSingle();

  if (!data) {
    rateLimitCache.set(key, { count: 0, windowStart: now, syncedAt: now });
    return { allowed: true, retryAfterSec: 0, count: 0 };
  }

  const windowStart = new Date(data.window_start).getTime();
  const elapsed = now - windowStart;

  if (elapsed >= windowMs) {
    rateLimitCache.set(key, { count: 0, windowStart: now, syncedAt: now });
    return { allowed: true, retryAfterSec: 0, count: 0 };
  }

  rateLimitCache.set(key, { count: data.count, windowStart, syncedAt: now });

  if (data.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((windowMs - elapsed) / 1000)),
      count: data.count,
    };
  }

  return { allowed: true, retryAfterSec: 0, count: data.count };
}

export async function recordRateLimitHit(key: string, windowMs: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  const mem = rateLimitCache.get(key);
  if (!mem || now - mem.windowStart >= windowMs) {
    rateLimitCache.set(key, { count: 1, windowStart: now, syncedAt: now });
  } else {
    rateLimitCache.set(key, { count: mem.count + 1, windowStart: mem.windowStart, syncedAt: now });
  }

  const { data } = await supabase
    .from('rate_limits')
    .select('key, count, window_start')
    .eq('key', key)
    .maybeSingle();

  if (!data || now - new Date(data.window_start).getTime() >= windowMs) {
    await supabase.from('rate_limits').upsert(
      {
        key,
        count: 1,
        window_start: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );
    return;
  }

  const nextCount = data.count + 1;
  rateLimitCache.set(key, {
    count: nextCount,
    windowStart: new Date(data.window_start).getTime(),
    syncedAt: now,
  });

  await supabase
    .from('rate_limits')
    .update({
      count: nextCount,
      updated_at: nowIso,
    })
    .eq('key', key);
}

export async function clearRateLimit(key: string): Promise<void> {
  rateLimitCache.delete(key);
  const supabase = getSupabaseAdmin();
  await supabase.from('rate_limits').delete().eq('key', key);
}
