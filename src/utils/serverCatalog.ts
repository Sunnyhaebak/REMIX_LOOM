import {
  PRODUCTS,
  type Product,
  type ProductDetailSpec,
  type ProductDimensions,
  type ProductLine,
  ProductSizeOption,
} from '../data/products.js';
import { getStoreDatabasePool } from './storeDatabase.js';
import { filterCatalogProducts } from './storeLogic.js';

interface DbProductRow {
  id: string;
  slug: string;
  name: string;
  line: string;
  line_label: string;
  short_spec: string;
  card_meta: string | null;
  description: string;
  full_description: unknown;
  price_usd: string | number;
  price_inr: string | number;
  price_eur: string | number;
  color_name: string;
  swatch_hex: string;
  material_spec: string;
  closure: string;
  pocket_spec: string;
  weight_grams: number;
  care_note: string;
  dimensions: unknown;
  detail_specs: unknown;
  size_options: unknown;
  badge_text: string | null;
  is_pixel_edition: boolean;
  pixel_prefix: string | null;
  normal_title: string | null;
  is_apparel: boolean;
  cutout_url: string | null;
  secondary_url: string | null;
  lifestyle_url: string | null;
}

const CACHE_TTL_MS = 60_000;
const FALLBACK_CATALOG = filterCatalogProducts(PRODUCTS, 'all');
let cachedCatalog: { expiresAt: number; items: Product[] } | null = null;

function parseSizeOptions(value: unknown): ProductSizeOption[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const options: ProductSizeOption[] = [];
  const labels = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'object' || item === null) return undefined;
    const option = item as Record<string, unknown>;
    if (typeof option.label !== 'string' || typeof option.isAvailable !== 'boolean') {
      return undefined;
    }
    const label = option.label.trim();
    const key = label.toLocaleLowerCase();
    if (!label || labels.has(key)) return undefined;
    labels.add(key);
    options.push({ label, isAvailable: option.isAvailable });
  }
  return options;
}

export function invalidateServerCatalogCache(): void {
  cachedCatalog = null;
}

export async function getServerCatalog(): Promise<Product[]> {
  const now = Date.now();
  if (cachedCatalog && cachedCatalog.expiresAt > now) {
    return cachedCatalog.items;
  }

  const pool = getStoreDatabasePool();
  if (!pool) return FALLBACK_CATALOG;

  try {
    const { rows } = await pool.query<DbProductRow>(
      `select
         p.id, p.slug, p.name, p.line, p.line_label, p.short_spec, p.card_meta,
         p.description, p.full_description, p.price_usd, p.price_inr, p.price_eur,
         p.color_name, p.swatch_hex, p.material_spec, p.closure, p.pocket_spec,
         p.weight_grams, p.care_note, p.dimensions, p.detail_specs, p.size_options,
         p.badge_text, p.is_pixel_edition, p.pixel_prefix, p.normal_title, p.is_apparel,
         (
           select ma.public_url
           from public.product_images pi
           join public.media_assets ma on ma.id = pi.media_asset_id
           where pi.product_id = p.id and pi.role = 'cutout'
             and ma.is_active = true and ma.uploaded_at is not null
           order by pi.sort_order asc
           limit 1
         ) as cutout_url,
         (
           select ma.public_url
           from public.product_images pi
           join public.media_assets ma on ma.id = pi.media_asset_id
           where pi.product_id = p.id and pi.role = 'secondary_cutout'
             and ma.is_active = true and ma.uploaded_at is not null
           order by pi.sort_order asc
           limit 1
         ) as secondary_url,
         (
           select ma.public_url
           from public.product_images pi
           join public.media_assets ma on ma.id = pi.media_asset_id
           where pi.product_id = p.id and pi.role = 'lifestyle'
             and ma.is_active = true and ma.uploaded_at is not null
           order by pi.sort_order asc
           limit 1
         ) as lifestyle_url
       from public.products p
       where p.is_active = true
       order by p.sort_order asc, p.id asc`
    );

    if (rows.length === 0) return FALLBACK_CATALOG;

    const fallbackById = new Map(PRODUCTS.map((item) => [item.id, item]));
    const items: Product[] = [];

    for (const row of rows) {
      const fallback = fallbackById.get(row.id);
      const cutoutImage = row.cutout_url ?? fallback?.cutoutImage ?? '';
      if (!cutoutImage) continue;

      items.push({
        id: row.id,
        slug: row.slug,
        name: row.name,
        line: row.line as ProductLine,
        lineLabel: row.line_label,
        shortSpec: row.short_spec,
        cardMeta: row.card_meta ?? undefined,
        description: row.description,
        fullDescription: Array.isArray(row.full_description)
          ? row.full_description.filter((s): s is string => typeof s === 'string')
          : undefined,
        priceUsd: Number(row.price_usd),
        priceInr: Number(row.price_inr),
        priceEur: Number(row.price_eur),
        colorName: row.color_name,
        swatchHex: row.swatch_hex,
        materialSpec: row.material_spec,
        closure: row.closure,
        pocketSpec: row.pocket_spec,
        weightGrams: Number(row.weight_grams),
        careNote: row.care_note,
        dimensions: row.dimensions as ProductDimensions,
        detailSpecs: Array.isArray(row.detail_specs)
          ? (row.detail_specs as ProductDetailSpec[])
          : undefined,
        sizeOptions: parseSizeOptions(row.size_options),
        image: row.lifestyle_url ?? fallback?.image ?? cutoutImage,
        cutoutImage,
        insideCutoutImage: row.secondary_url ?? fallback?.insideCutoutImage ?? cutoutImage,
        galleryAlts: fallback?.galleryAlts,
        badgeText: row.badge_text ?? undefined,
        isPixelEdition: row.is_pixel_edition,
        pixelPrefix: row.pixel_prefix ?? undefined,
        normalTitle: row.normal_title ?? undefined,
        isApparel: row.is_apparel,
      });
    }

    if (items.length === 0) return FALLBACK_CATALOG;
    cachedCatalog = { expiresAt: now + CACHE_TTL_MS, items };
    return items;
  } catch {
    return FALLBACK_CATALOG;
  }
}
