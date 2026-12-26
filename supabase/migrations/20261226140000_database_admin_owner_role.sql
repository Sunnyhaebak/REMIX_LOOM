alter table public.catalog_admins
  add column if not exists is_owner boolean not null default false;

create unique index if not exists catalog_admins_single_owner_idx
  on public.catalog_admins (is_owner)
  where is_owner = true;
