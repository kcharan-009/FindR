import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { loadEnv } from '../config/env';

const BUCKET = 'documents';
let client: SupabaseClient | undefined;

function bucket() {
  if (!client) {
    const env = loadEnv();
    client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client.storage.from(BUCKET);
}

export const storage = {
  async upload(path: string, data: Uint8Array): Promise<void> {
    const { error } = await bucket().upload(path, data, { contentType: 'application/pdf', upsert: false });
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
  },

  async download(path: string): Promise<Uint8Array> {
    const { data, error } = await bucket().download(path);
    if (error || !data) throw new Error(`Storage download failed: ${error?.message ?? 'no data'}`);
    return new Uint8Array(await data.arrayBuffer());
  },

  /** Removing a file that does not exist is not an error. */
  async remove(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    const { error } = await bucket().remove(paths);
    if (error) throw new Error(`Storage delete failed: ${error.message}`);
  },

  async exists(path: string): Promise<boolean> {
    const slash = path.lastIndexOf('/');
    const { data, error } = await bucket().list(path.slice(0, slash), { search: path.slice(slash + 1) });
    if (error) throw new Error(`Storage list failed: ${error.message}`);
    return data.some((entry) => entry.name === path.slice(slash + 1));
  },

  async signedUrl(path: string, seconds: number): Promise<string> {
    const { data, error } = await bucket().createSignedUrl(path, seconds);
    if (error || !data) throw new Error(`Signing failed: ${error?.message ?? 'no data'}`);
    return data.signedUrl;
  },
};

export const storagePath = (userId: string, documentId: string, versionId: string) =>
  `${userId}/${documentId}/${versionId}.pdf`;
