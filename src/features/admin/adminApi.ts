import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { getStoreDatabasePool } from '../../utils/storeDatabase.js';
import { getSupabaseAuthClient } from '../../utils/supabaseAuthServer.js';
import { invalidateServerCatalogCache } from '../../utils/serverCatalog.js';
import { notifyAdminsOfPaidOrder } from '../orders/adminOrderNotifications.js';

const MEDIA_BUCKET = 'store-media';
const MAX_IMAGE_BYTES = 1_500_000;
const MAX_TOTAL_IMAGE_BYTES = 3_000_000;
const MAX_IMAGES = 5;
const ALLOWED_LINES = new Set(['pants', 'tee', 'jacket']);

export interface AdminApiResult {
  status: number;
  body: Record<string, unknown>;
}

interface AdminImageInput {
  fileName: string;
  mimeType: string;
  dataBase64: string;
  altText: string;
}

interface ProductInput {
  name: string;
  line: string;
  description: string;
  size: string;
  material: string;
  colorName: string;
  priceUsd: number;
  priceInr: number;
  priceEur: number;
  images: AdminImageInput[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function error(status: number, message: string): AdminApiResult {
  return { status, body: { error: message } };
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length > 0 && text.length <= maxLength ? text : null;
}

function parsePrice(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 1_000_000) {
    return null;
  }
  return Math.round(value * 100) / 100;
}

function parseProductInput(value: unknown): ProductInput | null {
  if (!isRecord(value) || !Array.isArray(value.images)) return null;

  const name = cleanText(value.name, 120);
  const line = cleanText(value.line, 16);
  const description = cleanText(value.description, 2000);
  const size = cleanText(value.size, 80);
  const material = cleanText(value.material, 120);
  const colorName = cleanText(value.colorName, 80);
  const priceUsd = parsePrice(value.priceUsd);
  const priceInr = parsePrice(value.priceInr);
  const priceEur = parsePrice(value.priceEur);

  if (
    !name ||
    !line ||
    !ALLOWED_LINES.has(line) ||
    !description ||
    !size ||
    !material ||
    !colorName ||
    priceUsd === null ||
    priceInr === null ||
    priceEur === null ||
    value.images.length === 0 ||
    value.images.length > MAX_IMAGES
  ) {
    return null;
  }

  const images: AdminImageInput[] = [];
  let totalImageBytes = 0;
  for (const image of value.images) {
    if (!isRecord(image)) return null;
    const fileName = cleanText(image.fileName, 180);
    const mimeType = cleanText(image.mimeType, 40);
    const dataBase64 = cleanText(image.dataBase64, 2_100_000);
    const altText = cleanText(image.altText, 240);
    if (
      !fileName ||
      !mimeType ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType) ||
      !dataBase64 ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(dataBase64) ||
      !altText
    ) {
      return null;
    }
    const bytes = Buffer.from(dataBase64, 'base64');
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return null;
    totalImageBytes += bytes.length;
    if (totalImageBytes > MAX_TOTAL_IMAGE_BYTES) return null;
    images.push({ fileName, mimeType, dataBase64, altText });
  }

  return {
    name,
    line,
    description,
    size,
    material,
    colorName,
    priceUsd,
    priceInr,
    priceEur,
    images,
  };
}

function getStorageClient() {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;
  return createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function authorize(
  authorization: string | undefined
): Promise<
  | { ok: true; email: string; isOwner: boolean }
  | { ok: false; response: AdminApiResult }
> {
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { ok: false, response: error(401, 'Sign in to access the admin workspace.') };
  }

  const authClient = getSupabaseAuthClient();
  if (!authClient) {
    return { ok: false, response: error(503, 'Supabase authentication is not configured.') };
  }

  const { data, error: authError } = await authClient.auth.getUser(match[1]);
  const email = data.user?.email?.trim().toLowerCase();
  if (authError || !data.user || !email || !data.user.email_confirmed_at) {
    return { ok: false, response: error(401, 'Your sign-in is invalid or your email is not verified.') };
  }

  const database = getStoreDatabasePool();
  if (!database) {
    return { ok: false, response: error(503, 'The admin database is not configured.') };
  }
  const { rows } = await database.query<{ is_owner: boolean }>(
    'select is_owner from public.catalog_admins where email = $1',
    [email]
  );
  const admin = rows[0];
  if (!admin) {
    return { ok: false, response: error(403, 'This account is not authorized to manage the catalog.') };
  }

  return { ok: true, email, isOwner: admin.is_owner };
}

function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

async function createProduct(body: unknown, adminEmail: string): Promise<AdminApiResult> {
  const input = parseProductInput(body);
  if (!input) {
    return error(400, 'Enter valid product details, prices, and 1–5 supported product images.');
  }

  const database = getStoreDatabasePool();
  if (!database) {
    return error(503, 'The product database is not configured.');
  }
  const storage = getStorageClient();
  if (!storage) {
    return error(503, 'Product image storage is not configured on the server.');
  }

  const id = randomUUID();
  const slug = `${slugify(input.name) || 'product'}-${id.slice(0, 8)}`;
  const lineLabel = input.line === 'tee' ? 'Shirts' : input.line === 'jacket' ? 'Jackets' : 'Pants';
  const dimensions = {
    widthCm: 0,
    heightCm: 0,
    depthCm: 0,
    strapDropCm: 0,
    widthIn: 0,
    heightIn: 0,
    depthIn: 0,
    strapDropIn: 0,
    laptopFit: `Size ${input.size}`,
  };
  const detailSpecs = [
    { label: 'Fabric', value: input.material },
    { label: 'Size', value: input.size },
    { label: 'Colour', value: input.colorName },
  ];

  const uploadedPaths: string[] = [];
  const uploadedAssets: Array<{
    objectPath: string;
    fileName: string;
    publicUrl: string;
    mimeType: string;
    bytes: Buffer;
    altText: string;
  }> = [];
  const publicBase = `${(process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL)?.replace(/\/$/, '')}/storage/v1/object/public/${MEDIA_BUCKET}`;

  try {
    for (const [index, image] of input.images.entries()) {
      const extension = image.mimeType === 'image/png' ? 'png' : image.mimeType === 'image/webp' ? 'webp' : 'jpg';
      const objectPath = `catalog/${id}/${randomUUID()}.${extension}`;
      const bytes = Buffer.from(image.dataBase64, 'base64');
      const { error: uploadError } = await storage.storage
        .from(MEDIA_BUCKET)
        .upload(objectPath, bytes, {
          contentType: image.mimeType,
          cacheControl: '31536000',
          upsert: false,
        });
      if (uploadError) {
        throw new Error(`Could not upload product image ${index + 1}: ${uploadError.message}`);
      }
      uploadedPaths.push(objectPath);
      uploadedAssets.push({
        objectPath,
        fileName: `${id}-${index + 1}.${extension}`,
        publicUrl: `${publicBase}/${objectPath}`,
        mimeType: image.mimeType,
        bytes,
        altText: image.altText,
      });
    }

    const client = await database.connect();
    try {
      await client.query('begin');
      const sortResult = await client.query<{ next_order: number }>(
        'select coalesce(max(sort_order), -1) + 1 as next_order from public.products'
      );
      const sortOrder = sortResult.rows[0].next_order;
      await client.query(
        `insert into public.products (
           id, slug, name, line, line_label, short_spec, card_meta, description,
           full_description, price_usd, price_inr, price_eur, color_name, swatch_hex,
           material_spec, closure, pocket_spec, weight_grams, care_note, dimensions,
           detail_specs, is_apparel, is_active, sort_order
         ) values (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
           $15,'','',0,$16,$17,$18,true,true,$19
         )`,
        [
          id,
          slug,
          input.name,
          input.line,
          lineLabel,
          `${input.material} · Size ${input.size}`,
          `Size ${input.size}`,
          input.description,
          JSON.stringify([input.description]),
          input.priceUsd,
          input.priceInr,
          input.priceEur,
          input.colorName,
          '#343438',
          input.material,
          'Follow the garment care label.',
          JSON.stringify(dimensions),
          JSON.stringify(detailSpecs),
          sortOrder,
        ]
      );

      for (const [index, asset] of uploadedAssets.entries()) {
        const assetKind = index === 0 ? 'product_cutout' : 'product_lifestyle';
        const { rows } = await client.query<{ id: string }>(
          `insert into public.media_assets (
             bucket_id, object_path, filename, public_url, mime_type, size_bytes,
             asset_kind, is_active, alt_text, uploaded_at
           ) values ($1,$2,$3,$4,$5,$6,$7,true,$8,now())
           returning id`,
          [
            MEDIA_BUCKET,
            asset.objectPath,
            asset.fileName,
            asset.publicUrl,
            asset.mimeType,
            asset.bytes.length,
            assetKind,
            asset.altText,
          ]
        );
        const assetId = rows[0].id;
        const roles =
          index === 0
            ? ['cutout', 'lifestyle']
            : index === 1
              ? ['secondary_cutout', 'lifestyle']
              : ['lifestyle'];
        for (const role of roles) {
          await client.query(
            `insert into public.product_images (product_id, media_asset_id, role, alt_text, sort_order)
             values ($1,$2,$3,$4,$5)`,
            [id, assetId, role, asset.altText, index]
          );
        }
      }
      await client.query('commit');
    } catch (dbError) {
      await client.query('rollback');
      throw dbError;
    } finally {
      client.release();
    }
  } catch (cause) {
    if (uploadedPaths.length > 0) {
      const { error: cleanupError } = await storage.storage.from(MEDIA_BUCKET).remove(uploadedPaths);
      if (cleanupError) {
        console.error('Admin product image cleanup failed:', cleanupError.message);
      }
    }
    throw cause;
  }

  invalidateServerCatalogCache();
  console.info(`Admin ${adminEmail} created product ${id}.`);
  return { status: 201, body: { id, slug, message: 'Product added to the storefront.' } };
}

async function updateProductSize(
  database: NonNullable<ReturnType<typeof getStoreDatabasePool>>,
  productId: string,
  body: unknown
): Promise<AdminApiResult> {
  const size = isRecord(body) ? cleanText(body.size, 80) : null;
  if (!size) return error(400, 'Enter a valid size or fit description.');

  const client = await database.connect();
  try {
    await client.query('begin');
    const { rows } = await client.query<{
      line: string;
      is_apparel: boolean;
      detail_specs: unknown;
    }>(
      `select line, is_apparel, detail_specs
       from public.products
       where id = $1
       for update`,
      [productId]
    );
    const product = rows[0];
    if (!product) {
      await client.query('rollback');
      return error(404, 'The product was not found.');
    }
    if (!product.is_apparel || !ALLOWED_LINES.has(product.line)) {
      await client.query('rollback');
      return error(400, 'Only apparel products have editable sizes.');
    }

    const sizeLabel = product.line === 'pants' ? 'Waist' : 'Size';
    const detailSpecs = Array.isArray(product.detail_specs)
      ? product.detail_specs.filter(
          (spec): spec is Record<string, unknown> =>
            isRecord(spec) &&
            typeof spec.label === 'string' &&
            typeof spec.value === 'string'
        )
      : [];
    const existingSizeLabel = detailSpecs.find(
      (spec) => spec.label === 'Size' || spec.label === 'Waist'
    )?.label;
    const label = existingSizeLabel ?? sizeLabel;
    const sizeSpec = { label, value: size };
    const sizeIndex = detailSpecs.findIndex((spec) => spec.label === label);
    if (sizeIndex === -1) {
      detailSpecs.push(sizeSpec);
    } else {
      detailSpecs[sizeIndex] = sizeSpec;
    }

    await client.query(
      `update public.products
       set card_meta = $2::text,
           short_spec = concat_ws(' · ', nullif(line_label, ''), nullif(material_spec, ''), $2::text),
           detail_specs = $3::jsonb,
           dimensions = jsonb_set(
             coalesce(dimensions, '{}'::jsonb),
             '{laptopFit}',
             to_jsonb($4::text),
             true
           ),
           full_description = (
             select coalesce(
               jsonb_agg(
                 case
                   when paragraph ~* '^Available in size '
                     then to_jsonb('Available in size ' || $5::text || '.')
                   else to_jsonb(paragraph)
                 end
                 order by ordinal
               ),
               '[]'::jsonb
             )
             from jsonb_array_elements_text(coalesce(full_description, '[]'::jsonb))
               with ordinality as paragraphs(paragraph, ordinal)
           )
       where id = $1::text`,
      [
        productId,
        `${label} ${size}`,
        JSON.stringify(detailSpecs),
        `${label} ${size}`,
        size,
      ]
    );
    await client.query('commit');
  } catch (cause) {
    try {
      await client.query('rollback');
    } catch (rollbackError) {
      console.error('Could not roll back product size update:', rollbackError);
    }
    throw cause;
  } finally {
    client.release();
  }

  invalidateServerCatalogCache();
  return { status: 200, body: { message: 'Product size updated.' } };
}

export async function handleAdminApiRequest(
  method: string,
  requestPath: string,
  authorization: string | undefined,
  body: unknown
): Promise<AdminApiResult> {
  try {
    const url = new URL(requestPath, 'http://localhost');
    const segments = url.pathname.split('/').filter(Boolean).slice(2);
    const auth = await authorize(authorization);
    if (!auth.ok) return auth.response;

    const database = getStoreDatabasePool();
    if (!database) return error(503, 'The admin database is not configured.');

    if (segments.length === 1 && segments[0] === 'session' && method === 'GET') {
      return { status: 200, body: { email: auth.email, isOwner: auth.isOwner } };
    }

    if (segments.length === 1 && segments[0] === 'products' && method === 'GET') {
      const { rows } = await database.query(
        `select id, name, line, short_spec, price_usd, price_inr, price_eur,
                is_active, is_apparel, created_at,
                coalesce((
                  select spec->>'value'
                  from jsonb_array_elements(coalesce(detail_specs, '[]'::jsonb)) as specs(spec)
                  where spec->>'label' in ('Size', 'Waist')
                  limit 1
                ), '') as size
         from public.products
         order by created_at desc, id desc`
      );
      return { status: 200, body: { products: rows } };
    }

    if (
      segments.length === 2 &&
      segments[0] === 'products' &&
      method === 'PATCH'
    ) {
      return await updateProductSize(database, decodeURIComponent(segments[1]), body);
    }

    if (segments.length === 1 && segments[0] === 'products' && method === 'POST') {
      return await createProduct(body, auth.email);
    }

    if (segments.length === 1 && segments[0] === 'orders' && method === 'GET') {
      const { rows } = await database.query(
        `select id, order_number, customer_name, customer_email, currency,
                amount_minor, order_data, paid_at, admin_notification_status,
                admin_notification_error, admin_notification_sent_at
         from public.store_orders
         where payment_status = 'paid'
         order by paid_at desc
         limit 100`
      );
      return { status: 200, body: { orders: rows } };
    }

    if (
      segments.length === 2 &&
      segments[0] === 'orders' &&
      segments[1] === 'notify' &&
      method === 'POST'
    ) {
      const orderId = isRecord(body) && typeof body.orderId === 'string' ? body.orderId : '';
      if (!/^[a-f\d-]{36}$/i.test(orderId)) {
        return error(400, 'A valid order ID is required.');
      }
      const notification = await notifyAdminsOfPaidOrder(orderId);
      if (notification.status === 'failed' || notification.status === 'not_paid') {
        return { status: 503, body: { error: notification.message } };
      }
      return {
        status: 200,
        body: { status: notification.status, message: notification.message ?? 'Order email sent.' },
      };
    }

    if (segments.length === 1 && segments[0] === 'admins' && method === 'GET' && auth.isOwner) {
      const { rows } = await database.query<{
        email: string;
        is_owner: boolean;
        created_at: Date;
      }>(
        'select email, is_owner, created_at from public.catalog_admins order by is_owner desc, email'
      );
      return {
        status: 200,
        body: {
          admins: rows.map((row) => ({
            email: row.email,
            isOwner: row.is_owner,
            createdAt: row.created_at,
          })),
        },
      };
    }

    if (segments.length === 1 && segments[0] === 'admins' && method === 'POST' && auth.isOwner) {
      const email =
        isRecord(body) && typeof body.email === 'string'
          ? body.email.trim().toLowerCase()
          : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        return error(400, 'Enter a valid admin email address.');
      }
      const inserted = await database.query(
        `insert into public.catalog_admins (email, added_by, is_owner)
         values ($1,$2,false)
         on conflict (email) do nothing
         returning email`,
        [email, auth.email]
      );
      if (inserted.rowCount === 0) {
        const existing = await database.query<{ is_owner: boolean }>(
          'select is_owner from public.catalog_admins where email = $1',
          [email]
        );
        return existing.rows[0]?.is_owner
          ? error(400, 'The owner is already an administrator.')
          : error(409, 'This email already has admin access.');
      }
      return { status: 201, body: { email, message: 'Admin access granted.' } };
    }

    if (segments.length === 2 && segments[0] === 'admins' && method === 'DELETE' && auth.isOwner) {
      const email = decodeURIComponent(segments[1]).trim().toLowerCase();
      const removed = await database.query(
        'delete from public.catalog_admins where email = $1 and is_owner = false returning email',
        [email]
      );
      if (removed.rowCount === 0) {
        const existing = await database.query<{ is_owner: boolean }>(
          'select is_owner from public.catalog_admins where email = $1',
          [email]
        );
        if (existing.rows[0]?.is_owner) {
          return error(400, 'The database-designated owner cannot be removed.');
        }
        return error(404, 'This email does not have admin access.');
      }
      return { status: 200, body: { message: 'Admin access removed.' } };
    }

    if (
      (segments[0] === 'admins' && !auth.isOwner) ||
      (segments.length === 2 && segments[0] === 'admins')
    ) {
      return error(403, 'Only the database-designated owner can manage admin access.');
    }
    return error(404, 'Admin API route not found.');
  } catch (cause) {
    console.error('Admin API request failed:', cause);
    return error(500, 'The admin request could not be completed.');
  }
}
