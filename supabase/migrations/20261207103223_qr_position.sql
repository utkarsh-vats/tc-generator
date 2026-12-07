-- /supabase/migrations/20261207103223_qr_position.sql
-- Verification QR placement per school: front (bottom-right), back (bottom-centre) or off.
-- Replaces show_qr, which stays until the previous app build is gone; drop it in a later migration.

alter table public.schools
  add column if not exists qr_position text not null default 'front' check (qr_position in ('front', 'back', 'off'));

update public.schools set qr_position = 'off' where show_qr = false;
