import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, mapRpcError, ok, sanitizeText, validationError } from '@/lib/server/response';

const updatePocketSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama tabungan wajib diisi').max(100).optional(),
    description: z.string().max(500).nullable().optional(),
    target_amount: z.coerce
      .number()
      .int()
      .positive('Target nominal harus lebih dari 0')
      .nullable()
      .optional(),
    icon: z.string().trim().max(50).optional(),
    color: z.string().trim().max(20).optional(),
  })
  .strict();

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

    if (body && ('balance' in body || 'initial_balance' in body)) {
      return apiError(
        400,
        'BALANCE_DIRECT_EDIT_FORBIDDEN',
        'Saldo kantong tidak boleh diubah secara langsung. Gunakan endpoint Mutasi atau Pindah Saldo.'
      );
    }

    const parsed = updatePocketSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const updates: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updates.name = sanitizeText(parsed.data.name);
    if (parsed.data.description !== undefined) {
      updates.description = parsed.data.description ? sanitizeText(parsed.data.description) : null;
    }
    if (parsed.data.target_amount !== undefined) updates.target_amount = parsed.data.target_amount;
    if (parsed.data.icon !== undefined) updates.icon = sanitizeText(parsed.data.icon);
    if (parsed.data.color !== undefined) updates.color = sanitizeText(parsed.data.color);

    if (Object.keys(updates).length === 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Tidak ada field yang diperbarui.');
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('saving_pockets')
      .update(updates)
      .eq('id', id)
      .eq('is_archived', false)
      .select('id, name, description, balance, target_amount, icon, color, is_archived, created_at, updated_at')
      .maybeSingle();

    if (error) return mapRpcError(error);
    if (!data) return apiError(404, 'NOT_FOUND', 'Kantong tabungan tidak ditemukan.');

    return ok(
      {
        ...data,
        balance: Number(data.balance),
        target_amount: data.target_amount !== null ? Number(data.target_amount) : null,
      },
      'Kantong tabungan berhasil diperbarui.'
    );
  } catch (err) {
    console.error('[PATCH /api/v1/pockets/:id]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memperbarui kantong tabungan.');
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
    const { data, error } = await supabase.rpc('rpc_archive_pocket', {
      p_pocket_id: id,
    });

    if (error) return mapRpcError(error);

    return ok(data, 'Kantong tabungan berhasil dihapus.');
  } catch (err) {
    console.error('[DELETE /api/v1/pockets/:id]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal menghapus kantong tabungan.');
  }
}
