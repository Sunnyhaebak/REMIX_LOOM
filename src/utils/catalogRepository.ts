import type {
  Product,
  ProductDetailSpec,
  ProductDimensions,
  ProductGalleryImage,
  ProductLine,
  ProductSizeOption,
} from '../data/products.js';
import { PRODUCTS } from '../data/products.js';
import { supabase } from './supabaseClient.js';
import { filterCatalogProducts } from './storeLogic.js';

interface JoinedMediaAsset {
  public_url: string;
  is_active: boolean;
  uploaded_at: string | null;
}

interface JoinedProductImage {
  role: 'cutout' | 'secondary_cutout' | 'lifestyle' | 'raw_source';
  alt_text: string;
  sort_order: number;
  media_assets: JoinedMediaAsset | JoinedMediaAsset[] | null;
}

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  line: string;
  line_label: string;
  short_spec: string;
  card_meta: string | null;
  description: string;
  full_description: unknown;
  price_usd: number | string;
  price_inr: number | string;
  price_eur: number | string;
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
  sort_order: number;
  product_images?: JoinedProductImage[] | null;
}

const VALID_LINES = new Set<ProductLine>([
  'canvas',
  'microsuede',
  'pixel',
  'pants',
  'tee',
  'jacket',
]);
const FALLBACK_CATALOG = filterCatalogProducts(PRODUCTS, 'all');

function unwrapMediaAsset(
  value: JoinedMediaAsset | JoinedMediaAsset[] | null
): JoinedMediaAsset | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function isProductDimensions(value: unknown): value is ProductDimensions {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.widthCm === 'number' &&
    typeof v.heightCm === 'number' &&
    typeof v.depthCm === 'number' &&
    typeof v.strapDropCm === 'number' &&
    typeof v.widthIn === 'number' &&
    typeof v.heightIn === 'number' &&
    typeof v.depthIn === 'number' &&
    typeof v.strapDropIn === 'number' &&
    typeof v.laptopFit === 'string'
  );
}

function parseDetailSpecs(value: unknown): ProductDetailSpec[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const specs: ProductDetailSpec[] = [];
  for (const item of value) {
    if (
      typeof item === 'object' &&
      item !== null &&
      typeof (item as Record<string, unknown>).label === 'string' &&
      typeof (item as Record<string, unknown>).value === 'string'
    ) {
      specs.push({
        label: (item as Record<string, string>).label,
        value: (item as Record<string, string>).value,
      });
    }
  }
  return specs.length > 0 ? specs : undefined;
}

function parseStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list = value.filter((item): item is string => typeof item === 'string');
  return list.length > 0 ? list : undefined;
}

function parseSizeOptions(value: unknown): ProductSizeOption[] | null {
  if (!Array.isArray(value)) return null;
  const options: ProductSizeOption[] = [];
  const labels = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'object' || item === null) return null;
    const option = item as Record<string, unknown>;
    if (typeof option.label !== 'string' || typeof option.isAvailable !== 'boolean') {
      return null;
    }
    const label = option.label.trim();
    const normalized = label.toLocaleLowerCase();
    if (!label || labels.has(normalized)) return null;
    labels.add(normalized);
    options.push({ label, isAvailable: option.isAvailable });
  }
  return options;
}

function mapProductRow(row: ProductRow, fallbackById: Map<string, Product>): Product | null {
  if (!VALID_LINES.has(row.line as ProductLine)) return null;
  if (!isProductDimensions(row.dimensions)) return null;
  const sizeOptions = parseSizeOptions(row.size_options);
  if (!sizeOptions) return null;

  const fallback = fallbackById.get(row.id);
  const images = [...(row.product_images ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  const uploadedUrlForRole = (
    role: JoinedProductImage['role']
  ): { url: string; alt: string } | null => {
    for (const img of images) {
      if (img.role !== role) continue;
      const asset = unwrapMediaAsset(img.media_assets);
      if (asset && asset.is_active && asset.uploaded_at && asset.public_url) {
        return { url: asset.public_url, alt: img.alt_text };
      }
    }
    return null;
  };

  const cutout = uploadedUrlForRole('cutout');
  const secondary = uploadedUrlForRole('secondary_cutout');
  const lifestyle = uploadedUrlForRole('lifestyle');
  const galleryImages: ProductGalleryImage[] = images.flatMap((img) => {
    if (img.role !== 'lifestyle') return [];
    const asset = unwrapMediaAsset(img.media_assets);
    if (!asset || !asset.is_active || !asset.uploaded_at || !asset.public_url) return [];
    return [{ src: asset.public_url, alt: img.alt_text }];
  });

  const cutoutImage = cutout?.url ?? fallback?.cutoutImage ?? '';
  const insideCutoutImage = secondary?.url ?? fallback?.insideCutoutImage ?? cutoutImage;
  const image = lifestyle?.url ?? fallback?.image ?? cutoutImage;

  if (!cutoutImage) return null;

  const galleryAlts: [string, string] | undefined =
    cutout?.alt && secondary?.alt
      ? [cutout.alt, secondary.alt]
      : fallback?.galleryAlts;

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    line: row.line as ProductLine,
    lineLabel: row.line_label,
    shortSpec: row.short_spec,
    cardMeta: row.card_meta ?? undefined,
    description: row.description,
    fullDescription: parseStringArray(row.full_description),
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
    dimensions: row.dimensions,
    detailSpecs: parseDetailSpecs(row.detail_specs),
    sizeOptions,
    image,
    cutoutImage,
    insideCutoutImage,
    galleryAlts,
    galleryImages: galleryImages.length > 0 ? galleryImages : fallback?.galleryImages,
    badgeText: row.badge_text ?? undefined,
    isPixelEdition: row.is_pixel_edition,
    pixelPrefix: row.pixel_prefix ?? undefined,
    normalTitle: row.normal_title ?? undefined,
    isApparel: row.is_apparel,
  };
}

export async function fetchStoreCatalog(): Promise<Product[]> {
  if (!supabase) return FALLBACK_CATALOG;

  const { data, error } = await supabase
    .from('products')
    .select(
      `id, slug, name, line, line_label, short_spec, card_meta, description,
       full_description, price_usd, price_inr, price_eur, color_name, swatch_hex,
       material_spec, closure, pocket_spec, weight_grams, care_note, dimensions,
       detail_specs, size_options, badge_text, is_pixel_edition, pixel_prefix, normal_title,
       is_apparel, sort_order,
       product_images (
         role,
         alt_text,
         sort_order,
         media_assets ( public_url, is_active, uploaded_at )
       )`
    )
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error || !data || data.length === 0) {
    return FALLBACK_CATALOG;
  }

  const fallbackById = new Map(PRODUCTS.map((p) => [p.id, p]));
  const mapped = (data as unknown as ProductRow[])
    .map((row) => mapProductRow(row, fallbackById))
    .filter((item): item is Product => item !== null);

  return mapped.length > 0 ? mapped : FALLBACK_CATALOG;
}
