-- Catalog tables, media asset registry, and public store-media bucket for MEIN CRAFTR

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null default 'store-media',
  object_path text not null unique,
  filename text not null unique,
  public_url text not null,
  mime_type text not null check (mime_type in ('image/png', 'image/jpeg', 'image/webp')),
  size_bytes integer not null check (size_bytes > 0),
  width_px integer check (width_px is null or width_px > 0),
  height_px integer check (height_px is null or height_px > 0),
  sha256 text,
  asset_kind text not null check (
    asset_kind in (
      'product_cutout',
      'product_secondary_cutout',
      'product_lifestyle',
      'site_hero',
      'site_illustration',
      'raw_source'
    )
  ),
  is_active boolean not null default true,
  alt_text text not null default '',
  uploaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists media_assets_asset_kind_idx
  on public.media_assets (asset_kind);

create index if not exists media_assets_is_active_idx
  on public.media_assets (is_active)
  where is_active = true;

drop trigger if exists media_assets_set_updated_at on public.media_assets;
create trigger media_assets_set_updated_at
  before update on public.media_assets
  for each row execute function public.set_updated_at();

create table if not exists public.products (
  id text primary key,
  slug text not null unique,
  name text not null,
  line text not null check (line in ('canvas', 'microsuede', 'pixel', 'pants', 'tee', 'jacket')),
  line_label text not null,
  short_spec text not null,
  card_meta text,
  description text not null,
  full_description jsonb check (full_description is null or jsonb_typeof(full_description) = 'array'),
  price_usd numeric(10, 2) not null check (price_usd > 0),
  price_inr numeric(10, 2) not null check (price_inr > 0),
  price_eur numeric(10, 2) not null check (price_eur > 0),
  color_name text not null,
  swatch_hex text not null check (swatch_hex ~ '^#[0-9A-Fa-f]{6}$'),
  material_spec text not null,
  closure text not null,
  pocket_spec text not null,
  weight_grams integer not null check (weight_grams > 0),
  care_note text not null,
  dimensions jsonb not null check (jsonb_typeof(dimensions) = 'object'),
  detail_specs jsonb check (detail_specs is null or jsonb_typeof(detail_specs) = 'array'),
  badge_text text,
  is_pixel_edition boolean not null default false,
  pixel_prefix text,
  normal_title text,
  is_apparel boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_active_sort_idx
  on public.products (sort_order, id)
  where is_active = true;

create index if not exists products_line_idx
  on public.products (line);

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products (id) on delete cascade,
  media_asset_id uuid not null references public.media_assets (id) on delete restrict,
  role text not null check (role in ('cutout', 'secondary_cutout', 'lifestyle', 'raw_source')),
  alt_text text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (product_id, media_asset_id, role)
);

create index if not exists product_images_product_id_idx
  on public.product_images (product_id, sort_order);

create index if not exists product_images_media_asset_id_idx
  on public.product_images (media_asset_id);

-- Public read-only access for storefront catalog & media metadata
alter table public.media_assets enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;

drop policy if exists "Public can read active media assets" on public.media_assets;
create policy "Public can read active media assets"
  on public.media_assets for select to anon, authenticated
  using (is_active = true);

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products for select to anon, authenticated
  using (is_active = true);

drop policy if exists "Public can read images for active products" on public.product_images;
create policy "Public can read images for active products"
  on public.product_images for select to anon, authenticated
  using (
    exists (
      select 1
      from public.products as p
      where p.id = product_images.product_id
        and p.is_active = true
    )
  );

grant select on public.media_assets, public.products, public.product_images to anon, authenticated;
grant all on public.media_assets, public.products, public.product_images to service_role;

-- Create public store-media bucket (no broad SELECT policy on storage.objects so
-- public downloads work by URL without allowing anonymous bucket listing).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'store-media',
  'store-media',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
