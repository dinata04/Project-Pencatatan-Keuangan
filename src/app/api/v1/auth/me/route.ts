import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { ok } from '@/lib/server/response';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  return ok(
    {
      id: auth.user.id,
      full_name: auth.user.full_name,
      email: auth.user.email,
      role: auth.user.role,
      is_active: auth.user.is_active,
      last_login_at: auth.user.last_login_at,
    },
    'Profil pengguna berhasil dimuat.'
  );
}
