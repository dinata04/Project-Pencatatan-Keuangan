import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin, requireAuth } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, created, mapRpcError, ok, sanitizeText, validationError } from '@/lib/server/response';

const createPocketSchema = z.object({
  name: z.string().trim().min(1, 'Nama tabungan wajib diisi').max(100),
  description: z.string().max(500).optional().nullable(),
  initial_balance: z.coerce.number().int().min(0, 'Saldo awal tidak boleh negatif').default(0),
  target_amount: z.coerce
    .number()
    .int()
    .positive('Target nominal harus lebih dari 0')
    .nullable()
    .optional(),
  icon: z.string().trim().max(50).default('wallet'),
  color: z.string().trim().max(20).default('mint'),
});

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('saving_pockets')
      .select('id, name, description, balance, target_amount, icon, color, is_archived, created_at, updated_at')
      .eq('is_archived', false)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);

    const pockets = (data || []).map((p) => {
      const balance = Number(p.balance);
      const targetAmount = p.target_amount !== null ? Number(p.target_amount) : null;
      return {
        ...p,
        balance,
        target_amount: targetAmount,
        progress_percent:
          targetAmount && targetAmount > 0
            ? Math.min(100, Math.round((balance / targetAmount) * 100))
            : 0,
      };
    });

    const totalBalance = pockets.reduce((sum, p) => sum + p.balance, 0);

    return ok(
      {
        pockets,
        total_balance: totalBalance,
      },
      'Daftar kantong tabungan berhasil dimuat.'
    );
  } catch (err) {
    console.error('[GET /api/v1/pockets]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memuat kantong tabungan.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = createPocketSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('rpc_create_pocket', {
      p_name: sanitizeText(parsed.data.name),
      p_description: sanitizeText(parsed.data.description || ''),
      p_initial_balance: parsed.data.initial_balance,
      p_target_amount: parsed.data.target_amount ?? null,
      p_icon: sanitizeText(parsed.data.icon) || 'wallet',
      p_color: sanitizeText(parsed.data.color) || 'mint',
      p_user_id: auth.user.id,
    });

    if (error) return mapRpcError(error);

    const pocketRow = data?.pocket ?? data;
    const initTxRow = data?.initial_transaction ?? null;

    return created(
      {
        ...pocketRow,
        balance: Number(pocketRow.balance),
        target_amount: pocketRow.target_amount !== null ? Number(pocketRow.target_amount) : null,
        initial_transaction: initTxRow
          ? {
              ...initTxRow,
              amount: Number(initTxRow.amount),
              pocket_name: pocketRow.name,
              user_name: auth.user.full_name,
            }
          : null,
      },
      'Kantong tabungan baru berhasil dibuat.'
    );
  } catch (err) {
    console.error('[POST /api/v1/pockets]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal membuat kantong tabungan.');
  }
}