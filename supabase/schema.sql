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
  society                   text,
  website                   text,
  template_id               text not null default 'slc',
  show_header_logo          boolean not null default true,
  show_watermark            boolean not null default false,
  show_back_page            boolean not null default false,
  logo_path                 text, -- object path in the "logos" bucket
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- Columns added after the first release (no-ops on a fresh table)
alter table public.schools add column if not exists show_header_logo boolean not null default true;
alter table public.schools add column if not exists society text;
alter table public.schools add column if not exists website text;
alter table public.schools add column if not exists template_id text not null default 'slc';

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

-- Format suggestions: users upload a sample TC (PDF/DOCX/image) for us to implement.
-- Review them in the dashboard (Table Editor → format_suggestions, Storage → suggestions).
create table if not exists public.format_suggestions (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users on delete cascade,
  school_id  uuid references public.schools on delete set null,
  file_path  text not null, -- object path in the "suggestions" bucket
  file_name  text not null,
  note       text,
  status     text not null default 'new' check (status in ('new', 'in progress', 'done', 'declined')),
  created_at timestamptz not null default now()
);

alter table public.format_suggestions enable row level security;

drop policy if exists "owner adds and sees own suggestions" on public.format_suggestions;
create policy "owner adds and sees own suggestions" on public.format_suggestions
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Private bucket, 10 MB per file, sample formats only; objects at <user id>/<uuid>-<file name>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('suggestions', 'suggestions', false, 10485760, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png', 'image/jpeg', 'image/webp'
])
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "owner uploads own suggestions" on storage.objects;
create policy "owner uploads own suggestions" on storage.objects
  for all to authenticated
  using (bucket_id = 'suggestions' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'suggestions' and (storage.foldername(name))[1] = auth.uid()::text);

-- Self-service account deletion: removes the caller's auth user; schools and suggestions
-- cascade. The app deletes the user's storage files first (storage isn't cleared by SQL).
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
