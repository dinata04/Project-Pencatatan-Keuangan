import type { NextRequest } from 'next/server';
import { getSupabaseAdmin } from './supabaseAdmin';

export function getClientIp(request: NextRequest): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') || 'unknown';
}

export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number; count: number }> {
  const supabase = getSupabaseAdmin();
  const now = Date.now();

  const { data } = await supabase
    .from('rate_limits')
    .select('key, count, window_start')
    .eq('key', key)
    .maybeSingle();

  if (!data) {
    return { allowed: true, retryAfterSec: 0, count: 0 };
  }

  const windowStart = new Date(data.window_start).getTime();
  const elapsed = now - windowStart;

  if (elapsed >= windowMs) {
    return { allowed: true, retryAfterSec: 0, count: 0 };
  }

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

  await supabase
    .from('rate_limits')
    .update({
      count: data.count + 1,
      updated_at: nowIso,
    })
    .eq('key', key);
}

export async function clearRateLimit(key: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('rate_limits').delete().eq('key', key);
}
