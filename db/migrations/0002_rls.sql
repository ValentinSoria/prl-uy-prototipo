-- ─────────────────────────────────────────────────────────────
-- 0002 · Row Level Security
-- Toda la lectura/escritura pasa por el servidor (Next.js) con una
-- conexión privilegiada. En Supabase, los roles "anon" y
-- "authenticated" (clave pública del navegador) NO deben poder
-- leer ni escribir ninguna tabla: RLS activo y sin políticas
-- equivale a "denegar todo" para esos roles.
-- Si en el futuro se expone el catálogo vía PostgREST, agregar
-- políticas de solo lectura explícitas (ver docs/05-seguridad.md).
-- ─────────────────────────────────────────────────────────────
alter table categories             enable row level security;
alter table collections            enable row level security;
alter table products               enable row level security;
alter table product_colors         enable row level security;
alter table variants               enable row level security;
alter table locations              enable row level security;
alter table inventory              enable row level security;
alter table inventory_movements    enable row level security;
alter table customers              enable row level security;
alter table customer_addresses     enable row level security;
alter table password_resets        enable row level security;
alter table admin_users            enable row level security;
alter table orders                 enable row level security;
alter table order_items            enable row level security;
alter table order_events           enable row level security;
alter table payments               enable row level security;
alter table payment_events         enable row level security;
alter table return_requests        enable row level security;
alter table promotions             enable row level security;
alter table settings               enable row level security;
alter table content_blocks         enable row level security;
alter table pages                  enable row level security;
alter table newsletter_subscribers enable row level security;
alter table restock_requests       enable row level security;
alter table contact_messages       enable row level security;
alter table email_outbox           enable row level security;
alter table audit_log              enable row level security;
