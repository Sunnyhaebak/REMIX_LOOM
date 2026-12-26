import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { Pool } from 'pg';
import { PRODUCTS, type Product } from '../src/data/products.js';

dotenv.config({ path: ['.env.local', '.env'] });

const BUCKET_ID = 'store-media';
const IMAGES_DIR = path.resolve(process.cwd(), 'src/assets/images');

type AssetKind =
  | 'product_cutout'
  | 'product_secondary_cutout'
  | 'product_lifestyle'
  | 'site_hero'
  | 'site_illustration'
  | 'raw_source';

type ProductImageRole = 'cutout' | 'secondary_cutout' | 'lifestyle' | 'raw_source';

interface AssetLink {
  productId: string;
  role: ProductImageRole;
  altText: string;
  sortOrder: number;
}

interface MediaManifestItem {
  filename: string;
  filePath: string;
  objectPath: string;
  mimeType: 'image/png' | 'image/jpeg';
  sizeBytes: number;
  widthPx: number | null;
  heightPx: number | null;
  sha256: string;
  assetKind: AssetKind;
  isActive: boolean;
  altText: string;
  links: AssetLink[];
}

function getImageDimensions(
  buffer: Buffer,
  mimeType: 'image/png' | 'image/jpeg'
): { width: number | null; height: number | null } {
  if (mimeType === 'image/png' && buffer.length >= 24) {
    if (buffer.readUInt32BE(0) === 0x89504e47) {
      return {
        width: buffer.readUInt32BE(16),
        height: buffer.readUInt32BE(20),
      };
    }
  }
  if (mimeType === 'image/jpeg' && buffer.length > 4) {
    let offset = 2;
    while (offset < buffer.length - 8) {
      if (buffer[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buffer[offset + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return {
          height: buffer.readUInt16BE(offset + 5),
          width: buffer.readUInt16BE(offset + 7),
        };
      }
      const segmentLength = buffer.readUInt16BE(offset + 2);
      if (segmentLength < 2) break;
      offset += 2 + segmentLength;
    }
  }
  return { width: null, height: null };
}

function basenameOf(urlPath: string): string {
  return path.basename(urlPath);
}

const RAW_SOURCE_PRODUCT_MAP: Record<string, { productId: string; altText: string }> = {
  'tote_grid_isolated_1796420261565.jpg': {
    productId: 'archival-grid-canvas',
    altText: 'Archival Grid Canvas Tote raw isolated source photograph',
  },
  'tote_inside_canvas_ecru_1796423212394.jpg': {
    productId: 'quiet-morning-canvas',
    altText: 'Natural ecru canvas tote interior raw source photograph',
  },
  'tote_inside_pixel_canvas_1796423213226.jpg': {
    productId: 'pixel-voxel-canvas',
    altText: 'VOXEL Craft Grid Canvas Tote interior raw source photograph',
  },
  'tote_inside_pixel_suede_1796423213772.jpg': {
    productId: 'pixel-block-suede',
    altText: 'BLOCK Quilt Microsuede Tote interior raw source photograph',
  },
  'tote_inside_suede_sand_1796423213081.jpg': {
    productId: 'zia-microsuede-sand',
    altText: 'Zia Microsuede Tote Warm Sand interior raw source photograph',
  },
  'tote_inside_suede_stone_1796423212905.jpg': {
    productId: 'zia-microsuede-stone',
    altText: 'Zia Microsuede Tote Stone Grey interior raw source photograph',
  },
  'tote_market_isolated_1796420260433.jpg': {
    productId: 'sunday-market-canvas',
    altText: 'Sunday Market Canvas Tote raw isolated source photograph',
  },
  'tote_morning_isolated_1796420260282.jpg': {
    productId: 'quiet-morning-canvas',
    altText: 'Quiet Morning Canvas Tote raw isolated source photograph',
  },
  'tote_sand_isolated_1796420261903.jpg': {
    productId: 'zia-microsuede-sand',
    altText: 'Zia Microsuede Tote Warm Sand raw isolated source photograph',
  },
  'tote_stone_isolated_1796420262034.jpg': {
    productId: 'zia-microsuede-stone',
    altText: 'Zia Microsuede Tote Stone Grey raw isolated source photograph',
  },
  'wrap_trousers_chocolate_side.jpg': {
    productId: 'wrap-trousers-chocolate',
    altText: 'The Wrap Trousers — Chocolate Brown side raw source photograph',
  },
};

function buildManifest(products: Product[]): MediaManifestItem[] {
  const linksByFile = new Map<string, AssetLink[]>();
  const kindByFile = new Map<string, AssetKind>();
  const altByFile = new Map<string, string>();

  const pushLink = (filename: string, link: AssetLink, kind: AssetKind) => {
    const existing = linksByFile.get(filename) ?? [];
    existing.push(link);
    linksByFile.set(filename, existing);
    if (!kindByFile.has(filename)) kindByFile.set(filename, kind);
    if (!altByFile.has(filename)) altByFile.set(filename, link.altText);
  };

  for (const product of products) {
    pushLink(
      basenameOf(product.cutoutImage),
      {
        productId: product.id,
        role: 'cutout',
        altText: product.galleryAlts?.[0] ?? `${product.name} exterior front studio photograph`,
        sortOrder: 0,
      },
      'product_cutout'
    );
    pushLink(
      basenameOf(product.insideCutoutImage),
      {
        productId: product.id,
        role: 'secondary_cutout',
        altText: product.galleryAlts?.[1] ?? `${product.name} interior pocket studio photograph`,
        sortOrder: 1,
      },
      'product_secondary_cutout'
    );
    pushLink(
      basenameOf(product.image),
      {
        productId: product.id,
        role: 'lifestyle',
        altText: `${product.name} editorial photograph`,
        sortOrder: 2,
      },
      'product_lifestyle'
    );
    product.galleryImages?.forEach((image, index) => {
      pushLink(
        basenameOf(image.src),
        {
          productId: product.id,
          role: 'lifestyle',
          altText: image.alt,
          sortOrder: 3 + index,
        },
        'product_lifestyle'
      );
    });
  }

  for (const [filename, meta] of Object.entries(RAW_SOURCE_PRODUCT_MAP)) {
    pushLink(
      filename,
      {
        productId: meta.productId,
        role: 'raw_source',
        altText: meta.altText,
        sortOrder: 10,
      },
      'raw_source'
    );
  }

  kindByFile.set('hero_tote_collection_1796417870954.jpg', 'site_hero');
  altByFile.set('hero_tote_collection_1796417870954.jpg', 'MEIN CRAFTR tote collection hero image');
  kindByFile.set('anime_ledge_sitter_cutout.png', 'site_illustration');
  altByFile.set('anime_ledge_sitter_cutout.png', 'MEIN CRAFTR care companion illustration cutout');
  altByFile.set('distressed_denim_jacket_front.jpg', 'Distressed denim jacket front preview');
  altByFile.set('distressed_denim_jacket_back.jpg', 'Distressed denim jacket back preview');
  altByFile.set('distressed_denim_jacket_detail.jpg', 'Distressed denim jacket detail preview');
  kindByFile.set('anime_care_companion_1796419191913.jpg', 'raw_source');
  altByFile.set('anime_care_companion_1796419191913.jpg', 'Care companion raw source illustration');
  kindByFile.set('anime_ledge_sitter_1796419537928.jpg', 'raw_source');
  altByFile.set('anime_ledge_sitter_1796419537928.jpg', 'Ledge sitter raw source illustration');

  const files = readdirSync(IMAGES_DIR)
    .filter((name) => /\.(png|jpe?g)$/i.test(name))
    .sort();

  return files.map((filename) => {
    const filePath = path.join(IMAGES_DIR, filename);
    const buffer = readFileSync(filePath);
    const stats = statSync(filePath);
    const mimeType: 'image/png' | 'image/jpeg' = /\.png$/i.test(filename)
      ? 'image/png'
      : 'image/jpeg';
    const { width, height } = getImageDimensions(buffer, mimeType);
    const sha256 = createHash('sha256').update(buffer).digest('hex');
    const assetKind = kindByFile.get(filename) ?? 'raw_source';
    const folder =
      assetKind === 'site_hero' || assetKind === 'site_illustration'
        ? 'site'
        : assetKind === 'raw_source'
          ? 'archive'
          : 'catalog';

    return {
      filename,
      filePath,
      objectPath: `${folder}/${filename}`,
      mimeType,
      sizeBytes: stats.size,
      widthPx: width,
      heightPx: height,
      sha256,
      assetKind,
      isActive: assetKind !== 'raw_source',
      altText: altByFile.get(filename) ?? filename,
      links: linksByFile.get(filename) ?? [],
    };
  });
}

async function main() {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  const databaseUrl = process.env.DATABASE_URL;

  const manifest = buildManifest(PRODUCTS);
  console.log(`Discovered ${manifest.length} local image files in src/assets/images/.`);

  if (!supabaseUrl) {
    throw new Error('VITE_SUPABASE_URL is missing in .env.');
  }

  const dbOnly = process.argv.includes('--db-only');
  const uploadEnabled = !dbOnly;

  if (uploadEnabled && !serviceKey) {
    throw new Error(
      'Missing SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in .env. ' +
        'Add your server-only secret key from Supabase Dashboard -> Project Settings -> API Keys ' +
        'into .env (never commit it or use a VITE_ prefix), then re-run `npm run sync:media`.'
    );
  }

  if (!databaseUrl && !serviceKey) {
    throw new Error('Need DATABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env to sync database rows.');
  }

  const storageClient = serviceKey
    ? createClient(supabaseUrl, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

  const pool = databaseUrl
    ? new Pool({ connectionString: databaseUrl, max: 1, connectionTimeoutMillis: 8000 })
    : null;

  try {
    // 1. Upload files to Storage if enabled
    const uploadedPaths = new Set<string>();
    if (uploadEnabled && storageClient) {
      for (const item of manifest) {
        const fileBytes = readFileSync(item.filePath);
        const { error } = await storageClient.storage
          .from(BUCKET_ID)
          .upload(item.objectPath, fileBytes, {
            contentType: item.mimeType,
            cacheControl: '31536000',
            upsert: true,
          });
        if (error) {
          throw new Error(`Upload failed for ${item.objectPath}: ${error.message}`);
        }
        uploadedPaths.add(item.objectPath);
        console.log(`  UPLOADED ${item.objectPath} (${Math.round(item.sizeBytes / 1024)} KB)`);
      }
    }

    // 2. Sync products, media_assets, and product_images into Postgres
    const publicBase = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET_ID}`;
    if (pool) {
      const client = await pool.connect();
      try {
        await client.query('begin');

        for (let i = 0; i < PRODUCTS.length; i++) {
          const p = PRODUCTS[i];
          await client.query(
            `insert into public.products (
               id, slug, name, line, line_label, short_spec, card_meta, description,
               full_description, price_usd, price_inr, price_eur, color_name, swatch_hex,
               material_spec, closure, pocket_spec, weight_grams, care_note, dimensions,
               detail_specs, size_options, badge_text, is_pixel_edition, pixel_prefix, normal_title,
               is_apparel, is_active, sort_order
             ) values (
               $1,$2,$3,$4,$5,$6,$7,$8,
               $9,$10,$11,$12,$13,$14,
               $15,$16,$17,$18,$19,$20,
               $21,$22,$23,$24,$25,$26,
               $27,$28,$29
             )
             on conflict (id) do update set
               slug = excluded.slug,
               name = excluded.name,
               line = excluded.line,
               line_label = excluded.line_label,
               short_spec = case
                 when public.products.is_apparel then public.products.short_spec
                 else excluded.short_spec
               end,
               card_meta = case
                 when public.products.is_apparel then public.products.card_meta
                 else excluded.card_meta
               end,
               description = excluded.description,
               full_description = case
                 when public.products.is_apparel then public.products.full_description
                 else excluded.full_description
               end,
               price_usd = excluded.price_usd,
               price_inr = excluded.price_inr,
               price_eur = excluded.price_eur,
               color_name = excluded.color_name,
               swatch_hex = excluded.swatch_hex,
               material_spec = excluded.material_spec,
               closure = excluded.closure,
               pocket_spec = excluded.pocket_spec,
               weight_grams = excluded.weight_grams,
               care_note = excluded.care_note,
               dimensions = case
                 when public.products.is_apparel then public.products.dimensions
                 else excluded.dimensions
               end,
               detail_specs = case
                 when public.products.is_apparel then public.products.detail_specs
                 else excluded.detail_specs
               end,
               badge_text = excluded.badge_text,
               is_pixel_edition = excluded.is_pixel_edition,
               pixel_prefix = excluded.pixel_prefix,
               normal_title = excluded.normal_title,
               is_apparel = excluded.is_apparel,
               is_active = excluded.is_active,
               sort_order = excluded.sort_order`,
            [
              p.id,
              p.slug,
              p.name,
              p.line,
              p.lineLabel,
              p.shortSpec,
              p.cardMeta ?? null,
              p.description,
              p.fullDescription ? JSON.stringify(p.fullDescription) : null,
              p.priceUsd,
              p.priceInr,
              p.priceEur,
              p.colorName,
              p.swatchHex,
              p.materialSpec,
              p.closure,
              p.pocketSpec,
              p.weightGrams,
              p.careNote,
              JSON.stringify(p.dimensions),
              p.detailSpecs ? JSON.stringify(p.detailSpecs) : null,
              JSON.stringify(p.sizeOptions ?? []),
              p.badgeText ?? null,
              Boolean(p.isPixelEdition),
              p.pixelPrefix ?? null,
              p.normalTitle ?? null,
              Boolean(p.isApparel),
              p.line === 'pants' || p.line === 'tee' || p.line === 'jacket',
              i,
            ]
          );
        }

        const assetIdByFilename = new Map<string, string>();
        for (const item of manifest) {
          const publicUrl = `${publicBase}/${item.objectPath}`;
          const markUploaded = uploadedPaths.has(item.objectPath);
          const { rows } = await client.query<{ id: string }>(
            `insert into public.media_assets (
               bucket_id, object_path, filename, public_url, mime_type, size_bytes,
               width_px, height_px, sha256, asset_kind, is_active, alt_text, uploaded_at
             ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, case when $13 then now() else null end)
             on conflict (filename) do update set
               object_path = excluded.object_path,
               public_url = excluded.public_url,
               mime_type = excluded.mime_type,
               size_bytes = excluded.size_bytes,
               width_px = excluded.width_px,
               height_px = excluded.height_px,
               sha256 = excluded.sha256,
               asset_kind = excluded.asset_kind,
               is_active = excluded.is_active,
               alt_text = excluded.alt_text,
               uploaded_at = case
                 when $13 then now()
                 else public.media_assets.uploaded_at
               end
             returning id`,
            [
              BUCKET_ID,
              item.objectPath,
              item.filename,
              publicUrl,
              item.mimeType,
              item.sizeBytes,
              item.widthPx,
              item.heightPx,
              item.sha256,
              item.assetKind,
              item.isActive,
              item.altText,
              markUploaded,
            ]
          );
          assetIdByFilename.set(item.filename, rows[0].id);
        }

        for (const item of manifest) {
          const assetId = assetIdByFilename.get(item.filename);
          if (!assetId) continue;
          for (const link of item.links) {
            await client.query(
              `insert into public.product_images (product_id, media_asset_id, role, alt_text, sort_order)
               values ($1, $2, $3, $4, $5)
               on conflict (product_id, media_asset_id, role) do update set
                 alt_text = excluded.alt_text,
                 sort_order = excluded.sort_order`,
              [link.productId, assetId, link.role, link.altText, link.sortOrder]
            );
          }
        }

        await client.query('commit');
        console.log(`Synced ${PRODUCTS.length} products and ${manifest.length} media assets to Postgres.`);
      } catch (err) {
        await client.query('rollback');
        throw err;
      } finally {
        client.release();
      }
    }

    // 3. Verify uploaded public URLs respond 200
    if (uploadEnabled) {
      let okCount = 0;
      for (const item of manifest) {
        const publicUrl = `${publicBase}/${item.objectPath}`;
        const res = await fetch(publicUrl, { method: 'HEAD' });
        if (!res.ok) {
          throw new Error(`Public URL verification failed (${res.status}): ${publicUrl}`);
        }
        okCount++;
      }
      console.log(`Verified ${okCount}/${manifest.length} public URLs return HTTP 200.`);
    }
  } finally {
    await pool?.end();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
