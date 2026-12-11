create extension if not exists vector with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id) select id from auth.users on conflict do nothing;

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  current_version_id uuid,
  deleting_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index on public.documents (user_id, created_at desc);

create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  user_id uuid not null,
  version_number int not null,
  status text not null check (status in ('queued','processing','ready','failed','superseded')),
  error_code text,
  storage_path text,
  file_name text not null,
  size_bytes bigint not null,
  sha256 text not null,
  page_count int,
  created_at timestamptz not null default now(),
  foreign key (document_id, user_id) references public.documents(id, user_id) on delete cascade,
  unique (document_id, version_number),
  unique (id, document_id, user_id)
);
create unique index one_pending_version on public.document_versions(document_id)
  where status in ('queued','processing');

alter table public.documents add foreign key (current_version_id, id, user_id)
  references public.document_versions(id, document_id, user_id)
  deferrable initially deferred;

create table public.chunks (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  document_id uuid not null,
  user_id uuid not null,
  page_number int not null check (page_number > 0),
  chunk_index int not null,
  content text not null,
  token_count int not null,
  embedding extensions.vector(384) not null,
  embedding_model text not null,
  tsv tsvector generated always as (to_tsvector('english', content)) stored,
  foreign key (version_id, document_id, user_id)
    references public.document_versions(id, document_id, user_id) on delete cascade,
  unique (version_id, chunk_index)
);
create index on public.chunks (user_id, version_id);
create index on public.chunks using gin (tsv);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null,
  role text not null check (role in ('user','assistant')),
  content text not null,
  status text not null default 'complete'
    check (status in ('complete','insufficient','failed','redacted')),
  model text,
  created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id)
    references public.conversations(id, user_id) on delete cascade
);
create index on public.messages (conversation_id, created_at);

-- Every source given to the model, not only the ones it cited.
create table public.message_sources (
  message_id uuid not null references public.messages(id) on delete cascade,
  marker int not null,
  cited boolean not null,
  document_id uuid not null references public.documents(id) on delete cascade,
  version_id uuid not null references public.document_versions(id) on delete cascade,
  document_title text not null,
  version_number int not null,
  page_number int not null,
  snippet text,
  quote text,
  primary key (message_id, marker)
);
create index on public.message_sources (document_id);

-- RLS with no policies blocks Supabase's public REST API. The server connects
-- with a role that bypasses RLS and filters by user_id in every query.
alter table public.profiles enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.chunks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.message_sources enable row level security;

insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
  on conflict (id) do nothing;
