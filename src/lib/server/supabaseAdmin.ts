import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (cachedClient) return cachedClient;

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

  cachedClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return cachedClient;
}
