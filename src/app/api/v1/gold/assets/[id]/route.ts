import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, mapRpcError, ok, sanitizeText, validationError } from '@/lib/server/response';

const updateGoldSchema = z.object({
  brand: z.string().trim().min(1).max(50).optional(),
  weight_gram: z.coerce.number().positive('Berat emas harus lebih dari 0').optional(),
  quantity: z.coerce.number().int().positive('Jumlah keping minimal 1').optional(),
  purchase_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
    .optional(),
  purchase_price: z.coerce.number().int().min(0).nullable().optional(),
  serial_number: z.string().max(100).nullable().optional(),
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
    const parsed = updateGoldSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const updates: Record<string, unknown> = {};
    if (parsed.data.brand !== undefined) updates.brand = sanitizeText(parsed.data.brand);
    if (parsed.data.weight_gram !== undefined) {
      updates.weight_gram = Number(parsed.data.weight_gram.toFixed(3));
    }
    if (parsed.data.quantity !== undefined) updates.quantity = parsed.data.quantity;
    if (parsed.data.purchase_date !== undefined) updates.purchase_date = parsed.data.purchase_date;
    if (parsed.data.purchase_price !== undefined) {
      updates.purchase_price = parsed.data.purchase_price ?? 0;
    }
    if (parsed.data.serial_number !== undefined) {
      updates.serial_number = parsed.data.serial_number
        ? sanitizeText(parsed.data.serial_number)
        : null;
    }

    if (Object.keys(updates).length === 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Tidak ada field yang diperbarui.');
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('gold_assets')
      .update(updates)
      .eq('id', id)
      .select('id, brand, weight_gram, quantity, purchase_date, purchase_price, serial_number, created_by, created_at, updated_at')
      .maybeSingle();

    if (error) return mapRpcError(error);
    if (!data) return apiError(404, 'NOT_FOUND', 'Aset emas tidak ditemukan.');

    return ok(
      {
        ...data,
        weight_gram: Number(data.weight_gram),
        purchase_price: Number(data.purchase_price) || 0,
      },
      'Aset emas berhasil diperbarui.'
    );
  } catch (err) {
    console.error('[PATCH /api/v1/gold/assets/:id]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memperbarui aset emas.');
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
    const { data, error } = await supabase
      .from('gold_assets')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle();

    if (error) return mapRpcError(error);
    if (!data) return apiError(404, 'NOT_FOUND', 'Aset emas tidak ditemukan.');

    return ok(data, 'Aset emas telah dihapus.');
  } catch (err) {
    console.error('[DELETE /api/v1/gold/assets/:id]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal menghapus aset emas.');
  }
}
