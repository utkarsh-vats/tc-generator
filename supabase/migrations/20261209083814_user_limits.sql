-- /supabase/migrations/20261209083814_user_limits.sql
-- Per-user plan and limits. No row means the free plan. Users can read their own row; only the service role
-- (dashboard, SQL editor, the future SubLedger billing webhook) can change it.

create table if not exists public.profiles (
  id         uuid primary key references auth.users on delete cascade,
  plan       text not null default 'free',
  max_saved  int  not null default 5 check (max_saved >= 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "users read own profile" on public.profiles;
create policy "users read own profile" on public.profiles for select to authenticated using (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;

-- The save limit now comes from the user's profile (free plan: 5)
create or replace function public.certificate_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  max_saved int := coalesce((select p.max_saved from public.profiles p where p.id = new.owner_id), 5);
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
