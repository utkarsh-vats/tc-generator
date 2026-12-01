-- /supabase/schema.sql
-- Run once in the Supabase SQL editor. Re-running is safe.

-- School profiles: one row per school, owned by the signed-in user
create table if not exists public.schools (
  id                        uuid primary key default gen_random_uuid(),
  owner_id                  uuid not null default auth.uid() references auth.users on delete cascade,
  name                      text not null,
  address                   text,
  board                     text not null default 'CBSE' check (board in ('CBSE', 'ICSE', 'UP Board', 'Other')),
  board_custom              text,
  affiliation_number        text,
  school_code               text,
  phone                     text,
  email                     text,
  subtitle                  text,
  medium                    text check (medium in ('English', 'Hindi', 'Other')),
  medium_custom             text,
  recognition_status        text check (recognition_status in ('Recognised', 'Affiliated', 'Other')),
  recognition_status_custom text,
  certificate_title         text default 'SCHOOL LEAVING CERTIFICATE',
  show_header_logo          boolean not null default true,
  show_watermark            boolean not null default false,
  show_back_page            boolean not null default false,
  logo_path                 text, -- object path in the "logos" bucket
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- Columns added after the first release (no-ops on a fresh table)
alter table public.schools add column if not exists show_header_logo boolean not null default true;

create index if not exists schools_owner_id_idx on public.schools (owner_id);

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists schools_touch_updated_at on public.schools;
create trigger schools_touch_updated_at before update on public.schools
  for each row execute function public.touch_updated_at();

-- Row-level security: users only see and change their own schools
alter table public.schools enable row level security;

drop policy if exists "owner manages own schools" on public.schools;
create policy "owner manages own schools" on public.schools
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Logos: private bucket, objects stored at <user id>/<school id>.png
insert into storage.buckets (id, name, public)
values ('logos', 'logos', false)
on conflict (id) do nothing;

drop policy if exists "owner manages own logos" on storage.objects;
create policy "owner manages own logos" on storage.objects
  for all to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);
