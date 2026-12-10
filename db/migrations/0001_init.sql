-- ─────────────────────────────────────────────────────────────
-- 0001 · Esquema inicial
-- Compatible con PostgreSQL 15+ (Supabase) y PGlite (demo local).
-- Montos en pesos uruguayos enteros (sin decimales) en columnas *_price / total.
-- ─────────────────────────────────────────────────────────────

create table if not exists categories (
  id          text primary key,
  department  text not null check (department in ('hombre','mujer','accesorios')),
  slug        text not null,
  name        text not null,
  description text,
  sort        int  not null default 0,
  unique (department, slug)
);

create table if not exists collections (
  id          text primary key,
  slug        text not null unique,
  name        text not null,
  eyebrow     text,
  description text,
  image       text,
  sort        int not null default 0,
  featured    boolean not null default false
);

create table if not exists products (
  id                text primary key,
  slug              text not null unique,
  name              text not null,
  fit               text,
  description       text not null,
  department        text not null check (department in ('hombre','mujer','accesorios')),
  category_id       text not null references categories(id),
  collection_ids    text[] not null default '{}',
  garment           text not null,
  material          text,
  composition       text,
  care              text[] not null default '{}',
  details           text[] not null default '{}',
  fit_notes         text,
  price             int  not null check (price >= 0),
  compare_at_price  int  check (compare_at_price is null or compare_at_price > price),
  is_new            boolean not null default false,
  featured          boolean not null default false,
  is_icon           boolean not null default false,
  status            text not null default 'active' check (status in ('active','draft','archived')),
  size_chart        text,
  related_ids       text[] not null default '{}',
  complete_look_ids text[] not null default '{}',
  search_text       text not null default '',
  sort_order        int  not null default 0,
  is_demo           boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists products_category_idx on products(category_id);
create index if not exists products_status_idx on products(status);

create table if not exists product_colors (
  id         text primary key,
  product_id text not null references products(id) on delete cascade,
  code       text not null,
  name       text not null,
  hex        text not null,
  hex2       text,
  pattern    text not null default 'solid',
  family     text not null,
  images     jsonb not null default '[]'::jsonb,
  sort       int not null default 0,
  unique (product_id, code)
);

create table if not exists variants (
  id             text primary key,
  sku            text not null unique,
  product_id     text not null references products(id) on delete cascade,
  color_id       text not null references product_colors(id) on delete cascade,
  size           text not null,
  size_sort      int  not null default 0,
  price_override int  check (price_override is null or price_override >= 0),
  active         boolean not null default true
);
create index if not exists variants_product_idx on variants(product_id);

create table if not exists locations (
  id             text primary key,
  name           text not null,
  kind           text not null check (kind in ('store','warehouse')),
  address        text,
  city           text,
  department     text,
  phone          text,
  email          text,
  hours          jsonb not null default '[]'::jsonb,
  pickup_enabled boolean not null default false,
  ship_from      boolean not null default false,
  prep_hours     int not null default 24,
  sort           int not null default 0,
  active         boolean not null default true,
  confirmed      boolean not null default false,
  notes          text
);

create table if not exists inventory (
  variant_id          text not null references variants(id) on delete cascade,
  location_id         text not null references locations(id) on delete cascade,
  on_hand             int not null default 0 check (on_hand >= 0),
  reserved            int not null default 0 check (reserved >= 0),
  low_stock_threshold int not null default 2,
  updated_at          timestamptz not null default now(),
  primary key (variant_id, location_id),
  -- Prevención de sobreventa a nivel de base de datos
  constraint inventory_reserved_lte_on_hand check (reserved <= on_hand)
);

create table if not exists inventory_movements (
  id             bigserial primary key,
  variant_id     text not null,
  location_id    text not null,
  delta_on_hand  int not null default 0,
  delta_reserved int not null default 0,
  on_hand_after  int,
  reason         text not null,
  ref            text,
  actor          text,
  created_at     timestamptz not null default now()
);
create index if not exists inventory_movements_variant_idx on inventory_movements(variant_id, created_at desc);

create table if not exists customers (
  id                  uuid primary key default gen_random_uuid(),
  email               text not null unique,
  password_hash       text,
  first_name          text,
  last_name           text,
  phone               text,
  document            text,
  marketing_opt_in    boolean not null default false,
  marketing_opt_in_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table if not exists customer_addresses (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  label       text,
  first_name  text not null,
  last_name   text not null,
  phone       text,
  department  text not null,
  city        text not null,
  street      text not null,
  number      text not null,
  apartment   text,
  postal_code text,
  notes       text,
  is_default  boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists password_resets (
  token_hash  text primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  expires_at  timestamptz not null,
  used_at     timestamptz
);

create table if not exists admin_users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  name          text not null,
  password_hash text not null,
  role          text not null check (role in ('owner','manager','store')),
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

create sequence if not exists order_number_seq start 100101;

create table if not exists orders (
  id                     uuid primary key default gen_random_uuid(),
  number                 text not null unique,
  access_token           text not null unique,
  idempotency_key        text unique,
  customer_id            uuid references customers(id) on delete set null,
  email                  text not null,
  phone                  text,
  first_name             text not null,
  last_name              text not null,
  document               text,
  status                 text not null default 'pending_payment' check (status in
                           ('pending_payment','paid','preparing','ready_for_pickup','shipped','delivered','picked_up','cancelled','refunded')),
  payment_status         text not null default 'pending' check (payment_status in ('pending','approved','rejected','cancelled','refunded')),
  fulfillment            text not null check (fulfillment in ('shipping','pickup')),
  shipping_method        text,
  shipping_zone          text,
  shipping_address       jsonb,
  pickup_location_id     text references locations(id),
  pickup_code            text,
  pickup_person          jsonb,
  billing                jsonb not null default '{}'::jsonb,
  subtotal               int not null,
  discount               int not null default 0,
  shipping_cost          int not null default 0,
  total                  int not null check (total >= 0),
  currency               text not null default 'UYU',
  promo_code             text,
  payment_method         text,
  installments           int not null default 1,
  carrier                text,
  tracking_number        text,
  estimated_ready        text,
  marketing_opt_in       boolean not null default false,
  customer_notes         text,
  is_demo                boolean not null default false,
  reservation_expires_at timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  paid_at                timestamptz,
  completed_at           timestamptz,
  cancelled_at           timestamptz
);
create index if not exists orders_status_idx on orders(status, created_at desc);
create index if not exists orders_customer_idx on orders(customer_id, created_at desc);
create index if not exists orders_email_idx on orders(lower(email));

create table if not exists order_items (
  id          bigserial primary key,
  order_id    uuid not null references orders(id) on delete cascade,
  product_id  text not null,
  variant_id  text not null,
  sku         text not null,
  name        text not null,
  color_name  text not null,
  size        text not null,
  qty         int not null check (qty > 0),
  unit_price  int not null,
  line_total  int not null,
  location_id text not null,
  image       text
);
create index if not exists order_items_order_idx on order_items(order_id);

create table if not exists order_events (
  id         bigserial primary key,
  order_id   uuid not null references orders(id) on delete cascade,
  type       text not null,
  message    text not null,
  actor      text,
  visible_to_customer boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on order_events(order_id, created_at);

create table if not exists payments (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references orders(id) on delete cascade,
  provider       text not null,
  method         text not null,
  status         text not null default 'pending' check (status in ('pending','approved','rejected','cancelled','refunded')),
  amount         int not null,
  currency       text not null default 'UYU',
  installments   int not null default 1,
  provider_ref   text,
  failure_reason text,
  voucher_code   text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists payments_order_idx on payments(order_id, created_at desc);

-- Idempotencia de webhooks: un mismo evento del proveedor se procesa una sola vez.
create table if not exists payment_events (
  id          bigserial primary key,
  provider    text not null,
  event_id    text not null,
  payment_id  uuid,
  status      text,
  payload     jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);

create table if not exists return_requests (
  id            uuid primary key default gen_random_uuid(),
  number        text not null unique,
  order_id      uuid references orders(id) on delete set null,
  order_number  text not null,
  kind          text not null check (kind in ('exchange','return','withdrawal')),
  status        text not null default 'requested' check (status in ('requested','approved','received','completed','rejected')),
  items         jsonb not null default '[]'::jsonb,
  reason        text,
  resolution    text,
  contact_email text not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists promotions (
  code         text primary key,
  description  text not null,
  kind         text not null check (kind in ('percent','fixed','free_shipping')),
  value        int not null default 0,
  min_subtotal int not null default 0,
  active       boolean not null default true,
  starts_at    timestamptz,
  ends_at      timestamptz,
  usage_limit  int,
  used_count   int not null default 0,
  is_demo      boolean not null default true
);

create table if not exists settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

create table if not exists content_blocks (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

create table if not exists pages (
  slug                 text primary key,
  title                text not null,
  summary              text,
  body                 text not null,
  requires_legal_review boolean not null default false,
  updated_at           timestamptz not null default now(),
  updated_by           text
);

create table if not exists newsletter_subscribers (
  email      text primary key,
  first_name text,
  consent_at timestamptz not null default now(),
  source     text
);

create table if not exists restock_requests (
  id          bigserial primary key,
  variant_id  text not null references variants(id) on delete cascade,
  email       text not null,
  created_at  timestamptz not null default now(),
  notified_at timestamptz,
  unique (variant_id, email)
);

create table if not exists contact_messages (
  id           bigserial primary key,
  name         text not null,
  email        text not null,
  phone        text,
  topic        text not null,
  order_number text,
  message      text not null,
  status       text not null default 'new' check (status in ('new','answered','closed')),
  created_at   timestamptz not null default now()
);

create table if not exists email_outbox (
  id         bigserial primary key,
  to_email   text not null,
  subject    text not null,
  template   text not null,
  body_text  text not null,
  meta       jsonb not null default '{}'::jsonb,
  provider   text not null default 'outbox',
  created_at timestamptz not null default now(),
  sent_at    timestamptz
);

create table if not exists audit_log (
  id         bigserial primary key,
  actor      text not null,
  action     text not null,
  entity     text not null,
  entity_id  text,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
