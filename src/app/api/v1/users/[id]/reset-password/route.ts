import { NextRequest } from 'next/server';
import { z } from 'zod';
import { hashPassword, invalidateAuthUserCache, requireAdmin } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, mapRpcError, ok, validationError } from '@/lib/server/response';

const resetPasswordSchema = z.object({
  new_password: z.string().min(8, 'Kata sandi baru minimal 8 karakter').max(100),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const supabase = getSupabaseAdmin();
    const [existingRes, passwordHash] = await Promise.all([
      supabase
        .from('users')
        .select('id, full_name, token_version')
        .eq('id', id)
        .maybeSingle(),
      hashPassword(parsed.data.new_password),
    ]);

    if (existingRes.error) return mapRpcError(existingRes.error);
    const existing = existingRes.data;
    if (!existing) return apiError(404, 'NOT_FOUND', 'Anggota tidak ditemukan.');

    const [updateRes] = await Promise.all([
      supabase
        .from('users')
        .update({
          password_hash: passwordHash,
          token_version: existing.token_version + 1,
        })
        .eq('id', id),
      supabase
        .from('refresh_tokens')
        .update({ revoked_at: new Date().toISOString() })
        .eq('user_id', id)
        .is('revoked_at', null),
    ]);

    if (updateRes.error) return mapRpcError(updateRes.error);

    invalidateAuthUserCache(id);

    return ok(
      { id: existing.id, full_name: existing.full_name },
      `Kata sandi ${existing.full_name} berhasil direset dan seluruh sesi aktifnya dicabut.`
    );
  } catch (err) {
    console.error('[POST /api/v1/users/:id/reset-password]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal mereset kata sandi anggota.');
  }
}