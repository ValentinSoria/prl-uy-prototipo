-- Favoritos persistidos para clientes registrados (los invitados los guardan en su navegador).
create table if not exists customer_favorites (
  customer_id uuid not null references customers(id) on delete cascade,
  product_id  text not null references products(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (customer_id, product_id)
);
alter table customer_favorites enable row level security;
