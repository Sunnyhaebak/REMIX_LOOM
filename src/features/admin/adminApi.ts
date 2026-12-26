import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { ProductSizeOption } from '../../data/products.js';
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
  sizeOptions: ProductSizeOption[];
  material: string;
  colorName: string;
  priceUsd: number;
  priceInr: number;
  priceEur: number;
  images: AdminImageInput[];
}

function parseSizeOptions(value: unknown): ProductSizeOption[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 24) return null;
  const options: ProductSizeOption[] = [];
  const labels = new Set<string>();
  for (const option of value) {
    if (!isRecord(option) || typeof option.isAvailable !== 'boolean') return null;
    const label = cleanText(option.label, 80);
    if (!label || labels.has(label.toLocaleLowerCase())) return null;
    labels.add(label.toLocaleLowerCase());
    options.push({ label, isAvailable: option.isAvailable });
  }
  return options;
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

function normalizeAdminEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? email
    : null;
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
  const sizeOptions = parseSizeOptions(value.sizeOptions);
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
    !sizeOptions ||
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
    sizeOptions,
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

function getAdminRedirectUrl(): string {
  const siteUrl =
    process.env.ADMIN_SITE_URL ??
    (process.env.NODE_ENV === 'production'
      ? 'https://remix-loom.vercel.app'
      : 'http://localhost:3000');
  const url = new URL(siteUrl);
  if (
    (url.protocol !== 'https:' && url.hostname !== 'localhost') ||
    (url.protocol !== 'http:' && url.protocol !== 'https:')
  ) {
    throw new Error('ADMIN_SITE_URL must use HTTPS, except for localhost development.');
  }
  return new URL('/admin', url).toString();
}

async function sendAdminSetupEmail(email: string): Promise<void> {
  const serviceClient = getStorageClient();
  if (!serviceClient) {
    throw new Error('Supabase service-role configuration is missing.');
  }
  const redirectTo = getAdminRedirectUrl();
  const { error: inviteError } = await serviceClient.auth.admin.inviteUserByEmail(email, {
    redirectTo,
  });
  if (!inviteError) return;

  if (!/already.{0,30}(registered|exists)|user.*already/i.test(inviteError.message)) {
    console.error('Could not send Supabase admin invitation:', inviteError);
    throw new Error('Supabase could not send the admin setup email.');
  }

  const authClient = getSupabaseAuthClient();
  if (!authClient) {
    throw new Error('Supabase authentication is not configured.');
  }
  const { error: resetError } = await authClient.auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  if (resetError) {
    console.error('Could not send Supabase admin password reset:', resetError);
    throw new Error('Supabase could not send the admin password email.');
  }
}

async function requestAdminAccessLink(
  database: NonNullable<ReturnType<typeof getStoreDatabasePool>>,
  email: string
): Promise<AdminApiResult> {
  const { rows } = await database.query(
    'select email from public.catalog_admins where email = $1',
    [email]
  );
  if (rows.length === 0) {
    return {
      status: 200,
      body: { message: 'If this email is authorized for admin access, a setup email will be sent.' },
    };
  }

  const authClient = getSupabaseAuthClient();
  if (!authClient) {
    return error(503, 'Supabase authentication is not configured.');
  }
  const { error: resetError } = await authClient.auth.resetPasswordForEmail(email, {
    redirectTo: getAdminRedirectUrl(),
  });
  if (resetError) {
    console.error('Could not send Supabase admin password email:', resetError);
    return error(503, 'Could not send the admin password email. Check Supabase Auth email settings.');
  }
  return {
    status: 200,
    body: { message: 'If this email is authorized for admin access, a setup email will be sent.' },
  };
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
  const sizeLabel = input.line === 'pants' ? 'Waist' : 'Size';
  const sizeSummary = input.sizeOptions.map((option) => option.label).join(', ');
  const dimensions = {
    widthCm: 0,
    heightCm: 0,
    depthCm: 0,
    strapDropCm: 0,
    widthIn: 0,
    heightIn: 0,
    depthIn: 0,
    strapDropIn: 0,
    laptopFit: `${sizeLabel} ${sizeSummary}`,
  };
  const detailSpecs = [
    { label: 'Fabric', value: input.material },
    { label: sizeLabel, value: sizeSummary },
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
           detail_specs, size_options, is_apparel, is_active, sort_order
         ) values (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
           $15,'','',0,$16,$17,$18,$19::jsonb,true,true,$20
         )`,
        [
          id,
          slug,
          input.name,
          input.line,
          lineLabel,
          `${input.material} · ${sizeLabel} ${sizeSummary}`,
          `${sizeLabel} ${sizeSummary}`,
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
          JSON.stringify(input.sizeOptions),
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

async function updateProductSizeOptions(
  database: NonNullable<ReturnType<typeof getStoreDatabasePool>>,
  productId: string,
  body: unknown
): Promise<AdminApiResult> {
  const sizeOptions = isRecord(body) ? parseSizeOptions(body.sizeOptions) : null;
  if (!sizeOptions) {
    return error(400, 'Add at least one valid size option with an availability status.');
  }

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
    const sizeSummary = sizeOptions.map((option) => option.label).join(', ');
    const availableSizeSummary = sizeOptions
      .filter((option) => option.isAvailable)
      .map((option) => option.label)
      .join(', ');
    const detailSpecs = Array.isArray(product.detail_specs)
      ? product.detail_specs.filter(
          (spec): spec is Record<string, unknown> =>
            isRecord(spec) &&
            typeof spec.label === 'string' &&
            typeof spec.value === 'string' &&
            spec.label !== 'Size' &&
            spec.label !== 'Waist'
        )
      : [];
    detailSpecs.push({ label: sizeLabel, value: sizeSummary });

    await client.query(
      `update public.products
       set card_meta = $2::text,
           short_spec = concat_ws(' · ', nullif(material_spec, ''), $2::text),
           detail_specs = $3::jsonb,
           size_options = $4::jsonb,
           dimensions = jsonb_set(
             coalesce(dimensions, '{}'::jsonb),
             '{laptopFit}',
             to_jsonb($5::text),
             true
           ),
           full_description = (
             select coalesce(
               jsonb_agg(
                 case
                 when paragraph ~* '^Available in size(s)? '
                   or paragraph ~* '^Available sizes:'
                   then to_jsonb(
                     case
                       when $6::text = '' then 'All sizes are currently sold out.'
                       else 'Available sizes: ' || $6::text || '.'
                     end
                   )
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
        `${sizeLabel} ${sizeSummary}`,
        JSON.stringify(detailSpecs),
        JSON.stringify(sizeOptions),
        `${sizeLabel} ${sizeSummary}`,
        availableSizeSummary,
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
  return { status: 200, body: { message: 'Product size options updated.' } };
}

async function updateProductStatus(
  database: NonNullable<ReturnType<typeof getStoreDatabasePool>>,
  productId: string,
  body: unknown
): Promise<AdminApiResult> {
  if (!isRecord(body) || typeof body.isActive !== 'boolean') {
    return error(400, 'Choose whether this product should be available in the storefront.');
  }
  const { rows } = await database.query<{ is_active: boolean }>(
    `update public.products
     set is_active = $2
     where id = $1
     returning is_active`,
    [productId, body.isActive]
  );
  if (!rows[0]) return error(404, 'The product was not found.');
  invalidateServerCatalogCache();
  return {
    status: 200,
    body: { isActive: rows[0].is_active, message: 'Product availability updated.' },
  };
}

async function removeAdmin(
  database: NonNullable<ReturnType<typeof getStoreDatabasePool>>,
  email: string,
  currentEmail: string
): Promise<AdminApiResult> {
  if (email === currentEmail) {
    return error(400, 'You cannot remove your own access while signed in.');
  }

  const client = await database.connect();
  try {
    await client.query('begin');
    await client.query('lock table public.catalog_admins in exclusive mode');
    const existing = await client.query<{ is_owner: boolean }>(
      'select is_owner from public.catalog_admins where email = $1',
      [email]
    );
    if (!existing.rows[0]) {
      await client.query('rollback');
      return error(404, 'This email does not have admin access.');
    }

    if (existing.rows[0].is_owner) {
      const owners = await client.query<{ count: string }>(
        'select count(*)::text as count from public.catalog_admins where is_owner = true'
      );
      if (Number(owners.rows[0]?.count ?? '0') <= 1) {
        await client.query('rollback');
        return error(400, 'At least one superuser must remain.');
      }
    }

    await client.query('delete from public.catalog_admins where email = $1', [email]);
    await client.query('commit');
    return { status: 200, body: { message: 'Admin access removed.' } };
  } catch (cause) {
    try {
      await client.query('rollback');
    } catch (rollbackError) {
      console.error('Could not roll back admin removal:', rollbackError);
    }
    throw cause;
  } finally {
    client.release();
  }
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
    if (segments.length === 1 && segments[0] === 'access-link' && method === 'POST') {
      const email = isRecord(body) ? normalizeAdminEmail(body.email) : null;
      if (!email) return error(400, 'Enter a valid admin email address.');
      const database = getStoreDatabasePool();
      if (!database) return error(503, 'The admin database is not configured.');
      return await requestAdminAccessLink(database, email);
    }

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
                is_active, is_apparel, created_at, size_options
         from public.products
         order by created_at desc, id desc`
      );
      return { status: 200, body: { products: rows } };
    }

    if (
      segments.length === 3 &&
      segments[0] === 'products' &&
      segments[2] === 'status' &&
      method === 'PATCH'
    ) {
      return await updateProductStatus(database, decodeURIComponent(segments[1]), body);
    }

    if (
      segments.length === 2 &&
      segments[0] === 'products' &&
      method === 'PATCH'
    ) {
      return await updateProductSizeOptions(database, decodeURIComponent(segments[1]), body);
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
      const email = isRecord(body) ? normalizeAdminEmail(body.email) : null;
      if (!email) return error(400, 'Enter a valid admin email address.');
      const inserted = await database.query(
        `insert into public.catalog_admins (email, added_by, is_owner)
         values ($1,$2,true)
         on conflict (email) do nothing
         returning email`,
        [email, auth.email]
      );
      if (inserted.rowCount === 0) {
        return error(409, 'This email already has admin access.');
      }
      try {
        await sendAdminSetupEmail(email);
      } catch (cause) {
        try {
          await database.query(
            'delete from public.catalog_admins where email = $1 and added_by = $2 and is_owner = true',
            [email, auth.email]
          );
        } catch (rollbackError) {
          console.error('Could not remove an admin row after email setup failed:', rollbackError);
        }
        console.error('Could not complete Supabase setup email for the new admin:', cause);
        return error(
          503,
          'The admin was not added because Supabase could not send the setup email.'
        );
      }
      return {
        status: 201,
        body: { email, message: 'Superuser access granted. Supabase sent a password setup email.' },
      };
    }

    if (segments.length === 2 && segments[0] === 'admins' && method === 'DELETE' && auth.isOwner) {
      const email = decodeURIComponent(segments[1]).trim().toLowerCase();
      return await removeAdmin(database, email, auth.email);
    }

    if (
      (segments[0] === 'admins' && !auth.isOwner) ||
      (segments.length === 2 && segments[0] === 'admins')
    ) {
      return error(403, 'Only a superuser can manage admin access.');
    }
    return error(404, 'Admin API route not found.');
  } catch (cause) {
    console.error('Admin API request failed:', cause);
    return error(500, 'The admin request could not be completed.');
  }
}
