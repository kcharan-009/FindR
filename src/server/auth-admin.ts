import { createClient } from '@supabase/supabase-js';
import { loadEnv } from './config/env';

/** Removes the sign-in account. The database cascades from it to every row the user owns. */
export async function deleteAuthUser(userId: string): Promise<void> {
  const env = loadEnv();
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new Error(`Account removal failed: ${error.message}`);
}
