import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const globalForSupabase = globalThis as typeof globalThis & {
  __ckSupabaseAdmin?: SupabaseClient;
};

export function getSupabaseAdmin(): SupabaseClient {
  if (globalForSupabase.__ckSupabaseAdmin) return globalForSupabase.__ckSupabaseAdmin;

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    'https://mdvtmeecuxjxesbidkhp.supabase.co';

  const serviceKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();

  if (
    !serviceKey ||
    serviceKey.startsWith('your_') ||
    serviceKey.startsWith('PASTE_') ||
    serviceKey.startsWith('replace_')
  ) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY belum diisi di .env.local. Ambil Secret/service_role key dari Supabase Dashboard → Project Settings → API Keys, lalu restart npm run dev.'
    );
  }

  globalForSupabase.__ckSupabaseAdmin = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return globalForSupabase.__ckSupabaseAdmin;
}