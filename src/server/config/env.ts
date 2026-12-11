import { z } from 'zod';

const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

// Server-only settings. Never import this from a client component.
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  MAX_UPLOAD_MB: positiveInt(20),
  MAX_PAGES: positiveInt(500),
  MAX_DOCUMENTS_PER_USER: positiveInt(50),
  CHUNK_MAX_TOKENS: positiveInt(200),
  CHUNK_OVERLAP_TOKENS: z.coerce.number().int().min(0).default(40),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    // Report variable names only, never values.
    const names = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Missing or invalid environment variables: ${names}`);
  }
  return parsed.data;
}
