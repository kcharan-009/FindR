import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is not set');

const directory = new URL('../supabase/migrations/', import.meta.url);
const client = new pg.Client({ connectionString });
await client.connect();
try {
  await client.query(
    'create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now())',
  );
  await client.query('alter table public.schema_migrations enable row level security');
  const applied = await client.query<{ name: string }>('select name from public.schema_migrations');
  const done = new Set(applied.rows.map((row) => row.name));

  for (const name of (await readdir(directory)).filter((file) => file.endsWith('.sql')).sort()) {
    if (done.has(name)) continue;
    await client.query('begin');
    try {
      await client.query(await readFile(new URL(name, directory), 'utf8'));
      await client.query('insert into public.schema_migrations (name) values ($1)', [name]);
      await client.query('commit');
      console.log(`applied ${name}`);
    } catch (error) {
      await client.query('rollback');
      throw error;
    }
  }
} finally {
  await client.end();
}
