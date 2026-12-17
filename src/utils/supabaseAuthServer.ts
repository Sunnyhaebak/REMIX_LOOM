import { createClient } from '@supabase/supabase-js';

let authClient: ReturnType<typeof createClient> | null = null;

export function getSupabaseAuthClient() {
  if (authClient) return authClient;

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const publishableKey =
    process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !publishableKey) return null;

  authClient = createClient(supabaseUrl, publishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  return authClient;
}
