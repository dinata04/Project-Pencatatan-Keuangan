import { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, ok } from '@/lib/server/response';

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const supabase = getSupabaseAdmin();

    await supabase.from('transactions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('gold_assets').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('saving_pockets').delete().neq('id', '00000000-0000-0000-0000-000000000000');

    await supabase.from('saving_pockets').insert([
      { id: '20000000-0000-4000-8000-000000000001', name: 'Dana Darurat', description: 'Cadangan 6x pengeluaran rutin', balance: 85000000, target_amount: 100000000, icon: 'shield', color: 'mint', is_archived: false },
      { id: '20000000-0000-4000-8000-000000000002', name: 'Pendidikan Anak', description: 'Tabungan sekolah & kuliah', balance: 38500000, target_amount: 75000000, icon: 'grad', color: 'lavender', is_archived: false },
      { id: '20000000-0000-4000-8000-000000000003', name: 'Liburan Keluarga', description: 'Rencana liburan akhir tahun', balance: 16250000, target_amount: 20000000, icon: 'plane', color: 'sky', is_archived: false },
      { id: '20000000-0000-4000-8000-000000000004', name: 'Renovasi Rumah', description: 'Perbaikan dapur & kanopi', balance: 12400000, target_amount: 35000000, icon: 'home', color: 'gold', is_archived: false },
    ]);

    const creatorId = auth.user.id;
    await supabase.from('gold_assets').insert([
      { id: '30000000-0000-4000-8000-000000000001', brand: 'Antam', weight_gram: 10, quantity: 1, purchase_date: '2025-03-14', purchase_price: 13800000, serial_number: 'CertiCard Seri A-9821', created_by: creatorId },
      { id: '30000000-0000-4000-8000-000000000002', brand: 'Antam', weight_gram: 5, quantity: 2, purchase_date: '2025-08-22', purchase_price: 14450000, serial_number: 'Simpanan jangka panjang', created_by: creatorId },
      { id: '30000000-0000-4000-8000-000000000003', brand: 'Galeri24', weight_gram: 5, quantity: 1, purchase_date: '2026-01-10', purchase_price: 7350000, serial_number: 'Outlet Pegadaian', created_by: creatorId },
      { id: '30000000-0000-4000-8000-000000000004', brand: 'UBS', weight_gram: 2.5, quantity: 1, purchase_date: '2026-06-05', purchase_price: 3650000, serial_number: 'Hadiah keluarga', created_by: creatorId },
    ]);

    const { data: users } = await supabase.from('users').select('id, email');
    const findUser = (email: string) => users?.find((u) => u.email === email)?.id || creatorId;
    const u1 = findUser('admin@keluarga.id');
    const u2 = findUser('member@keluarga.id');
    const u3 = findUser('anak@keluarga.id');

    await supabase.from('transactions').insert([
      { id: '40000000-0000-4000-8000-000000000001', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u1, type: 'income', category: 'Gaji', amount: 18500000, transaction_date: '2026-12-01', notes: 'Gaji bulanan Ayah', receipt_name: 'slip_gaji_des.pdf' },
      { id: '40000000-0000-4000-8000-000000000002', pocket_id: '20000000-0000-4000-8000-000000000002', user_id: u2, type: 'income', category: 'Gaji', amount: 7500000, transaction_date: '2026-12-01', notes: 'Gaji bulanan Ibu' },
      { id: '40000000-0000-4000-8000-000000000003', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u2, type: 'expense', category: 'Belanja Bulanan', amount: 3450000, transaction_date: '2026-12-02', notes: 'Sembako & kebutuhan dapur', receipt_name: 'struk_belanja.jpg' },
      { id: '40000000-0000-4000-8000-000000000004', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u1, type: 'expense', category: 'Tagihan', amount: 1550000, transaction_date: '2026-12-03', notes: 'Listrik, PDAM & Internet' },
      { id: '40000000-0000-4000-8000-000000000005', pocket_id: '20000000-0000-4000-8000-000000000002', user_id: u2, type: 'expense', category: 'Pendidikan', amount: 2200000, transaction_date: '2026-12-03', notes: 'SPP & les bahasa Inggris' },
      { id: '40000000-0000-4000-8000-000000000006', pocket_id: '20000000-0000-4000-8000-000000000003', user_id: u1, type: 'income', category: 'Bonus', amount: 4000000, transaction_date: '2026-12-04', notes: 'Bonus akhir tahun' },
      { id: '40000000-0000-4000-8000-000000000007', pocket_id: '20000000-0000-4000-8000-000000000003', user_id: u3, type: 'expense', category: 'Hiburan', amount: 1150000, transaction_date: '2026-12-04', notes: 'Makan malam keluarga' },
      { id: '40000000-0000-4000-8000-000000000008', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u1, type: 'income', category: 'Gaji', amount: 25800000, transaction_date: '2026-11-01', notes: 'Gaji November' },
      { id: '40000000-0000-4000-8000-000000000009', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u2, type: 'expense', category: 'Belanja Bulanan', amount: 12400000, transaction_date: '2026-11-15', notes: 'Pengeluaran rutin November' },
      { id: '40000000-0000-4000-8000-000000000010', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u1, type: 'income', category: 'Gaji', amount: 24800000, transaction_date: '2026-10-01', notes: 'Gaji Oktober' },
      { id: '40000000-0000-4000-8000-000000000011', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u2, type: 'expense', category: 'Belanja Bulanan', amount: 13200000, transaction_date: '2026-10-14', notes: 'Pengeluaran rutin Oktober' },
      { id: '40000000-0000-4000-8000-000000000012', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u1, type: 'income', category: 'Gaji', amount: 25500000, transaction_date: '2026-09-01', notes: 'Gaji September' },
      { id: '40000000-0000-4000-8000-000000000013', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u1, type: 'expense', category: 'Tagihan', amount: 14100000, transaction_date: '2026-09-16', notes: 'Pengeluaran rutin September' },
      { id: '40000000-0000-4000-8000-000000000014', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u1, type: 'income', category: 'Gaji', amount: 23900000, transaction_date: '2026-08-01', notes: 'Gaji Agustus' },
      { id: '40000000-0000-4000-8000-000000000015', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u2, type: 'expense', category: 'Belanja Bulanan', amount: 11800000, transaction_date: '2026-08-19', notes: 'Pengeluaran rutin Agustus' },
      { id: '40000000-0000-4000-8000-000000000016', pocket_id: '20000000-0000-4000-8000-000000000001', user_id: u1, type: 'income', category: 'Bonus', amount: 27000000, transaction_date: '2026-07-01', notes: 'Gaji & Bonus Juli' },
      { id: '40000000-0000-4000-8000-000000000017', pocket_id: '20000000-0000-4000-8000-000000000002', user_id: u2, type: 'expense', category: 'Pendidikan', amount: 15600000, transaction_date: '2026-07-12', notes: 'Daftar ulang sekolah' },
    ]);

    await supabase.from('rate_limits').delete().eq('key', 'gold_sync:family');

    return ok(null, 'Data demo Celengan Kita berhasil dikembalikan.');
  } catch (err) {
    console.error('[POST /api/v1/demo/reset]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal mereset data demo.');
  }
}
