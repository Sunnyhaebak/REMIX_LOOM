create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null check (label in ('Home', 'Work', 'Other')),
  address jsonb not null check (jsonb_typeof(address) = 'object'),
  created_at timestamptz not null default now(),
  unique (user_id, label)
);

create table if not exists public.store_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_user_id uuid references auth.users (id) on delete set null,
  customer_email text not null,
  customer_name text not null,
  shipping_address jsonb not null check (jsonb_typeof(shipping_address) = 'object'),
  order_data jsonb not null check (jsonb_typeof(order_data) = 'object'),
  currency text not null check (currency in ('INR', 'USD', 'EUR')),
  amount_minor integer not null check (amount_minor > 0),
  payment_status text not null check (payment_status in ('pending', 'paid')),
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  tracking_code text not null,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists store_orders_customer_email_idx
  on public.store_orders (lower(customer_email));

create index if not exists store_orders_customer_user_id_idx
  on public.store_orders (customer_user_id);

create or replace function public.create_profile_for_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
  set email = excluded.email,
      full_name = case
        when public.profiles.full_name = '' then excluded.full_name
        else public.profiles.full_name
      end,
      updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.create_profile_for_new_auth_user();

revoke all on function public.create_profile_for_new_auth_user() from public, anon, authenticated;

create or replace function public.current_verified_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(users.email)
  from auth.users as users
  where users.id = (select auth.uid())
    and users.email_confirmed_at is not null;
$$;

revoke all on function public.current_verified_email() from public;
grant execute on function public.current_verified_email() to authenticated;

alter table public.profiles enable row level security;
alter table public.saved_addresses enable row level security;
alter table public.store_orders enable row level security;

drop policy if exists "Customers can read their profile" on public.profiles;
create policy "Customers can read their profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Customers can update their profile" on public.profiles;
create policy "Customers can update their profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Customers manage their saved addresses" on public.saved_addresses;
create policy "Customers manage their saved addresses"
  on public.saved_addresses for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Customers can read their verified-email orders" on public.store_orders;
create policy "Customers can read their verified-email orders"
  on public.store_orders for select to authenticated
  using (
    public.current_verified_email() is not null
    and (
      customer_user_id = (select auth.uid())
      or lower(customer_email) = (select public.current_verified_email())
    )
  );

grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.saved_addresses to authenticated;
grant select on public.store_orders to authenticated;
grant all on public.profiles, public.saved_addresses, public.store_orders to service_role;
