create table if not exists public.catalog_admins (
  email text primary key check (email = lower(email)),
  added_by text not null,
  created_at timestamptz not null default now()
);

alter table public.catalog_admins enable row level security;

revoke all on public.catalog_admins from anon, authenticated;
grant all on public.catalog_admins to service_role;

alter table public.products
  drop constraint if exists products_weight_grams_check;

alter table public.products
  add constraint products_weight_grams_check check (weight_grams >= 0);
