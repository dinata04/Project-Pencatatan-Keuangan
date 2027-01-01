import { NextRequest } from 'next/server';
import { z } from 'zod';
import { hashPassword, requireAdmin } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, created, mapRpcError, ok, sanitizeText, validationError } from '@/lib/server/response';

const createUserSchema = z.object({
  full_name: z.string().trim().min(1, 'Nama lengkap wajib diisi').max(100),
  email: z.string().trim().email('Format email tidak valid').max(150),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(100),
  role: z.enum(['admin', 'member']).default('member'),
  family_status: z.enum(['Kepala Keluarga', 'Istri', 'Anak']).default('Kepala Keluarga'),
});

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('users')
      .select('id, full_name, email, role, family_status, is_active, last_login_at, created_at, updated_at')
      .order('created_at', { ascending: true });

    if (error) return mapRpcError(error);

    return ok(data || [], 'Daftar anggota keluarga berhasil dimuat.');
  } catch (err) {
    console.error('[GET /api/v1/users]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memuat daftar anggota.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const email = parsed.data.email.toLowerCase();
    const supabase = getSupabaseAdmin();
    const passwordHash = await hashPassword(parsed.data.password);

    const { data, error } = await supabase
      .from('users')
      .insert({
        full_name: sanitizeText(parsed.data.full_name),
        email,
        password_hash: passwordHash,
        role: parsed.data.role,
        family_status: parsed.data.family_status,
        is_active: true,
      })
      .select('id, full_name, email, role, family_status, is_active, last_login_at, created_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        return apiError(409, 'EMAIL_ALREADY_EXISTS', 'Email sudah terdaftar pada anggota lain.', [
          { field: 'email', issue: `Email ${email} sudah digunakan` },
        ]);
      }
      return mapRpcError(error);
    }

    return created(data, 'Anggota baru berhasil ditambahkan.');
  } catch (err) {
    console.error('[POST /api/v1/users]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal menambahkan anggota baru.');
  }
}
