-- /supabase/migrations/20261207000000_baseline.sql
-- Baseline: the schema as built before migrations (formerly supabase/schema.sql). Already applied to
-- the live project, so it is marked applied with `supabase migration repair` rather than pushed.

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

-- ---------------------------------------------------------------------------------------------
-- Saved certificates (DESIGN §4c, SC1–SC4)
-- ---------------------------------------------------------------------------------------------

-- Per-school setting: print a verification QR code on saved certificates
alter table public.schools add column if not exists show_qr boolean not null default true;

create extension if not exists pgcrypto with schema extensions;

-- One row per saved certificate. `data` is a frozen snapshot:
--   { v: 1, template: "slc@1", school: {...}, student: {...}, meta: {...} }
-- with images as storage paths ("logos/<uid>/<sha256>", "photos/<uid>/<sha256>").
create table if not exists public.certificates (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users on delete cascade,
  school_id        uuid references public.schools on delete set null,
  data             jsonb not null,
  hash             text not null default '', -- SHA-256 of data, set by trigger
  share_token      text unique,
  share_expires_at timestamptz,
  created_at       timestamptz not null default now()
);

create index if not exists certificates_owner_id_idx on public.certificates (owner_id);
create index if not exists certificates_student_name_idx on public.certificates ((data #>> '{student,studentName}'));
create index if not exists certificates_admission_no_idx on public.certificates ((data #>> '{meta,admissionNumber}'));

-- Before insert: enforce the plan limit and fingerprint the snapshot (computed here, not by the client)
create or replace function public.certificate_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  max_saved constant int := 5; -- free plan; paid tiers later
begin
  perform pg_advisory_xact_lock(hashtext(new.owner_id::text)); -- serialises concurrent saves per user
  if (select count(*) from public.certificates where owner_id = new.owner_id) >= max_saved then
    raise exception 'You can keep up to % saved certificates. Delete one to free a slot.', max_saved
      using errcode = 'P0001';
  end if;
  new.hash := encode(extensions.digest(new.data::text, 'sha256'), 'hex');
  new.share_token := null;
  new.share_expires_at := null;
  return new;
end $$;

drop trigger if exists certificates_before_insert on public.certificates;
create trigger certificates_before_insert before insert on public.certificates
  for each row execute function public.certificate_before_insert();

-- Saved certificates are read-only: owners can read, add and delete, never update.
-- Sharing changes go through the functions below.
alter table public.certificates enable row level security;

drop policy if exists "owner reads own certificates" on public.certificates;
create policy "owner reads own certificates" on public.certificates
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists "owner adds own certificates" on public.certificates;
create policy "owner adds own certificates" on public.certificates
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "owner deletes own certificates" on public.certificates;
create policy "owner deletes own certificates" on public.certificates
  for delete to authenticated using (owner_id = auth.uid());

revoke update on public.certificates from authenticated, anon;

-- Share link: new random token, valid 30 days. Returns the token.
create or replace function public.share_certificate(cert_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  token text := encode(extensions.gen_random_bytes(18), 'hex');
begin
  update public.certificates
     set share_token = token, share_expires_at = now() + interval '30 days'
   where id = cert_id and owner_id = auth.uid();
  if not found then raise exception 'Certificate not found'; end if;
  return token;
end $$;

create or replace function public.unshare_certificate(cert_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.certificates set share_token = null, share_expires_at = null
   where id = cert_id and owner_id = auth.uid();
$$;

-- Public: the full certificate behind an active share link
create or replace function public.get_shared_certificate(token text)
returns table (id uuid, data jsonb, hash text, created_at timestamptz, share_expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.data, c.hash, c.created_at, c.share_expires_at
    from public.certificates c
   where c.share_token = token and c.share_expires_at > now();
$$;

-- Public: minimal facts for the QR verification page (works even when sharing is off)
create or replace function public.verify_certificate(cert_id uuid)
returns table (student_name text, admission_number text, class_at_leaving text, date_of_leaving text,
               date_of_issue text, school_name text, issued_at timestamptz, hash text)
language sql stable security definer set search_path = '' as $$
  select c.data #>> '{student,studentName}', c.data #>> '{meta,admissionNumber}',
         c.data #>> '{student,classAtLeaving}', c.data #>> '{student,dateOfLeaving}',
         c.data #>> '{meta,dateOfIssue}', c.data #>> '{school,schoolName}', c.created_at, c.hash
    from public.certificates c
   where c.id = cert_id;
$$;

-- Storage: lets a share-link viewer load only the logo/photo that shared certificate uses
create or replace function public.is_shared_file(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.certificates c
     where c.share_expires_at > now()
       and path in (c.data #>> '{school,schoolLogoUrl}', c.data #>> '{student,photo}')
  );
$$;

revoke all on function public.share_certificate(uuid), public.unshare_certificate(uuid) from public, anon;
grant execute on function public.share_certificate(uuid), public.unshare_certificate(uuid) to authenticated;
revoke all on function public.get_shared_certificate(text), public.verify_certificate(uuid), public.is_shared_file(text) from public;
grant execute on function public.get_shared_certificate(text), public.verify_certificate(uuid), public.is_shared_file(text) to anon, authenticated;

-- Student photos: private bucket, objects at <user id>/<sha256> (content-addressed, never overwritten)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "owner manages own photos" on storage.objects;
create policy "owner manages own photos" on storage.objects
  for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "anyone reads files of shared certificates" on storage.objects;
create policy "anyone reads files of shared certificates" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('logos', 'photos') and public.is_shared_file(bucket_id || '/' || name));
