-- ─────────────────────────────────────────────────────────────
-- 0004 · Fotos subidas desde el panel, guardadas en la base.
-- Así funcionan igual en un servidor propio y en hosting serverless
-- (Vercel), donde el disco no es persistente ni compartido.
-- ─────────────────────────────────────────────────────────────
create table if not exists media_uploads (
  name        text primary key check (name ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$'),
  mime        text not null check (mime in ('image/jpeg','image/png','image/webp')),
  data        bytea not null,
  bytes       int not null check (bytes > 0 and bytes <= 5242880),
  created_at  timestamptz not null default now()
);
alter table media_uploads enable row level security;
