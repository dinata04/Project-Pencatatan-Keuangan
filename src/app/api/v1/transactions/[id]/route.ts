import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, mapRpcError, ok, sanitizeText, validationError } from '@/lib/server/response';

const updateTxSchema = z.object({
  pocket_id: z.string().uuid('Kantong tabungan tidak valid'),
  type: z.enum(['income', 'expense']),
  category: z.string().trim().min(1, 'Kategori wajib diisi').max(50),
  amount: z.coerce.number().int().positive('Nominal harus lebih dari Rp 0'),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  notes: z.string().max(500).optional().nullable(),
  receipt_url: z.string().max(2000).optional().nullable(),
  receipt_name: z.string().max(255).optional().nullable(),
  keep_receipt: z.boolean().optional().default(true),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateTxSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('rpc_update_transaction', {
      p_tx_id: id,
      p_actor_id: auth.user.id,
      p_actor_role: auth.user.role,
      p_pocket_id: parsed.data.pocket_id,
      p_type: parsed.data.type,
      p_category: sanitizeText(parsed.data.category),
      p_amount: parsed.data.amount,
      p_transaction_date: parsed.data.transaction_date,
      p_notes: parsed.data.notes ? sanitizeText(parsed.data.notes) : null,
      p_receipt_url: parsed.data.receipt_url ?? null,
      p_receipt_name: parsed.data.receipt_name ? sanitizeText(parsed.data.receipt_name) : null,
      p_keep_receipt: parsed.data.keep_receipt,
    });

    if (error) return mapRpcError(error);

    return ok(
      {
        ...data,
        amount: Number(data.amount),
      },
      'Mutasi diperbarui & saldo kantong disesuaikan.'
    );
  } catch (err) {
    console.error('[PATCH /api/v1/transactions/:id]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memperbarui mutasi.');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('rpc_delete_transaction', {
      p_tx_id: id,
      p_actor_id: auth.user.id,
      p_actor_role: auth.user.role,
    });

    if (error) return mapRpcError(error);

    return ok(
      {
        ...data,
        amount: Number(data.amount),
      },
      'Transaksi dihapus & saldo kantong dikembalikan.'
    );
  } catch (err) {
    console.error('[DELETE /api/v1/transactions/:id]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal menghapus transaksi.');
  }
}
