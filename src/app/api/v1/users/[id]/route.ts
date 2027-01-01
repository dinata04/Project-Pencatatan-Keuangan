import { NextRequest } from 'next/server';
import { z } from 'zod';
import { invalidateAuthUserCache, requireAdmin } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, mapRpcError, ok, sanitizeText, validationError } from '@/lib/server/response';

const updateUserSchema = z.object({
  full_name: z.string().trim().min(1).max(100).optional(),
  email: z.string().trim().email('Format email tidak valid').max(150).optional(),
  role: z.enum(['admin', 'member']).optional(),
  family_status: z.enum(['Kepala Keluarga', 'Istri', 'Anak']).optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('rpc_update_user_guarded', {
      p_target_user_id: id,
      p_actor_user_id: auth.user.id,
      p_full_name: parsed.data.full_name ? sanitizeText(parsed.data.full_name) : null,
      p_email: parsed.data.email ? parsed.data.email.toLowerCase() : null,
      p_role: parsed.data.role ?? null,
      p_is_active: parsed.data.is_active ?? null,
      p_family_status: parsed.data.family_status ?? null,
    });

    if (error) return mapRpcError(error);

    invalidateAuthUserCache(id);

    return ok(
      {
        id: data.id,
        full_name: data.full_name,
        email: data.email,
        role: data.role,
        family_status: data.family_status || 'Kepala Keluarga',
        is_active: data.is_active,
        last_login_at: data.last_login_at,
        created_at: data.created_at,
        updated_at: data.updated_at,
      },
      'Data anggota berhasil diperbarui.'
    );
  } catch (err) {
    console.error('[PATCH /api/v1/users/:id]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memperbarui data anggota.');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('rpc_delete_user_guarded', {
      p_target_user_id: id,
      p_actor_user_id: auth.user.id,
    });

    if (error) return mapRpcError(error);

    invalidateAuthUserCache(id);

    return ok(
      {
        id: data.id,
        full_name: data.full_name,
        email: data.email,
      },
      `Anggota ${data.full_name} berhasil dihapus.`
    );
  } catch (err) {
    console.error('[DELETE /api/v1/users/:id]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal menghapus anggota.');
  }
}
