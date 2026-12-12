-- Additive only: lets an answer show how it was checked. Existing rows get empty defaults.
alter table public.messages add column dropped_reasons jsonb not null default '{}'::jsonb;
alter table public.messages add column kept_claims int not null default 0;
