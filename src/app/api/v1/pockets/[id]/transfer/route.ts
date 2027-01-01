import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, mapRpcError, ok, sanitizeText, validationError } from '@/lib/server/response';

const transferSchema = z.object({
  target_pocket_id: z.string().uuid('ID kantong tujuan tidak valid'),
  amount: z.coerce.number().int().positive('Nominal pindah saldo harus lebih dari 0'),
  notes: z.string().max(300).optional().nullable(),
  transaction_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
    .optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const { id: fromPocketId } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = transferSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('rpc_transfer_pocket', {
      p_from_pocket_id: fromPocketId,
      p_to_pocket_id: parsed.data.target_pocket_id,
      p_amount: parsed.data.amount,
      p_user_id: auth.user.id,
      p_notes: parsed.data.notes ? sanitizeText(parsed.data.notes) : null,
      p_transaction_date: parsed.data.transaction_date || new Date().toISOString().slice(0, 10),
    });

    if (error) return mapRpcError(error);

    return ok(data, 'Saldo berhasil dipindahkan antar kantong.');
  } catch (err) {
    console.error('[POST /api/v1/pockets/:id/transfer]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memindahkan saldo.');
  }
}
