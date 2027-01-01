import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, created, mapRpcError, ok, sanitizeText, validationError } from '@/lib/server/response';

const createTxSchema = z.object({
  pocket_id: z.string().uuid('Kantong tabungan tidak valid'),
  type: z.enum(['income', 'expense'], {
    message: 'Tipe mutasi harus income atau expense',
  }),
  category: z.string().trim().min(1, 'Kategori wajib diisi').max(50),
  amount: z.coerce.number().int().positive('Nominal harus lebih dari Rp 0'),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  notes: z.string().max(500).optional().nullable(),
  receipt_url: z.string().max(2000).optional().nullable(),
  receipt_name: z.string().max(255).optional().nullable(),
});

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit')) || 50));
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');
    const type = searchParams.get('type');
    const category = searchParams.get('category');
    const pocketId = searchParams.get('pocket_id');
    const userId = searchParams.get('user_id');
    const search = searchParams.get('search')?.trim();

    const supabase = getSupabaseAdmin();

    let listQuery = supabase
      .from('transactions')
      .select(
        'id, pocket_id, user_id, type, category, amount, transaction_date, notes, receipt_url, receipt_name, reference_id, created_at, updated_at',
        { count: 'exact' }
      );
    let summaryQuery = supabase.from('transactions').select('type, amount');

    if (startDate) {
      listQuery = listQuery.gte('transaction_date', startDate);
      summaryQuery = summaryQuery.gte('transaction_date', startDate);
    }
    if (endDate) {
      listQuery = listQuery.lte('transaction_date', endDate);
      summaryQuery = summaryQuery.lte('transaction_date', endDate);
    }
    if (type && type !== 'all') {
      listQuery = listQuery.eq('type', type);
      summaryQuery = summaryQuery.eq('type', type);
    }
    if (category && category !== 'all') {
      listQuery = listQuery.eq('category', category);
      summaryQuery = summaryQuery.eq('category', category);
    }
    if (pocketId && pocketId !== 'all') {
      listQuery = listQuery.eq('pocket_id', pocketId);
      summaryQuery = summaryQuery.eq('pocket_id', pocketId);
    }
    if (userId && userId !== 'all') {
      listQuery = listQuery.eq('user_id', userId);
      summaryQuery = summaryQuery.eq('user_id', userId);
    }
    if (search) {
      const cleanSearch = search.replace(/[,()%]/g, '');
      if (cleanSearch) {
        const orFilter = `notes.ilike.%${cleanSearch}%,category.ilike.%${cleanSearch}%`;
        listQuery = listQuery.or(orFilter);
        summaryQuery = summaryQuery.or(orFilter);
      }
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const orderedListQuery = listQuery
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, to);

    const [listRes, summaryRes, pocketsRes, usersRes] = await Promise.all([
      orderedListQuery,
      summaryQuery,
      supabase.from('saving_pockets').select('id, name'),
      supabase.from('users').select('id, full_name'),
    ]);

    if (listRes.error) return mapRpcError(listRes.error);
    if (summaryRes.error) return mapRpcError(summaryRes.error);

    const pocketMap = new Map((pocketsRes.data || []).map((p) => [p.id, p.name]));
    const userMap = new Map((usersRes.data || []).map((u) => [u.id, u.full_name]));

    const items = (listRes.data || []).map((t) => ({
      ...t,
      amount: Number(t.amount),
      pocket_name: pocketMap.get(t.pocket_id) || 'Umum',
      user_name: userMap.get(t.user_id) || 'Anggota',
    }));

    const summaryRows = summaryRes.data || [];
    const totalIn = summaryRows
      .filter((r) => r.type === 'income')
      .reduce((sum, r) => sum + Number(r.amount), 0);
    const totalOut = summaryRows
      .filter((r) => r.type === 'expense')
      .reduce((sum, r) => sum + Number(r.amount), 0);

    const totalItems = listRes.count ?? items.length;

    return ok(
      {
        items,
        summary: {
          total_in: totalIn,
          total_out: totalOut,
          net: totalIn - totalOut,
        },
      },
      'Daftar mutasi berhasil dimuat.',
      {
        page,
        limit,
        total_items: totalItems,
        total_pages: Math.max(1, Math.ceil(totalItems / limit)),
      }
    );
  } catch (err) {
    console.error('[GET /api/v1/transactions]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memuat riwayat transaksi.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = createTxSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('rpc_create_transaction', {
      p_pocket_id: parsed.data.pocket_id,
      p_user_id: auth.user.id,
      p_type: parsed.data.type,
      p_category: sanitizeText(parsed.data.category),
      p_amount: parsed.data.amount,
      p_transaction_date: parsed.data.transaction_date,
      p_notes: parsed.data.notes ? sanitizeText(parsed.data.notes) : null,
      p_receipt_url: parsed.data.receipt_url || null,
      p_receipt_name: parsed.data.receipt_name ? sanitizeText(parsed.data.receipt_name) : null,
    });

    if (error) return mapRpcError(error);

    return created(
      {
        ...data,
        amount: Number(data.amount),
      },
      'Mutasi berhasil dicatat.'
    );
  } catch (err) {
    console.error('[POST /api/v1/transactions]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal mencatat mutasi.');
  }
}
