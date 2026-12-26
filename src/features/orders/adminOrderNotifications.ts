import type { Pool, PoolClient, QueryResultRow } from 'pg';
import type { CurrencyCode, OrderConfirmation } from '../../utils/storeLogic.js';
import { getStoreDatabasePool } from '../../utils/storeDatabase.js';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const SENDING_LEASE_MS = 5 * 60 * 1000;

export interface AdminOrderNotificationResult {
  status: 'sent' | 'failed' | 'sending' | 'not_paid';
  message?: string;
}

interface NotificationOrderRow extends QueryResultRow {
  order_number: string;
  customer_name: string;
  customer_email: string;
  currency: CurrencyCode;
  order_data: unknown;
  payment_status: string;
  admin_notification_status: 'not_sent' | 'sending' | 'sent' | 'failed';
  admin_notification_attempted_at: Date | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isOrderConfirmation(value: unknown): value is OrderConfirmation {
  if (
    !isRecord(value) ||
    typeof value.orderNumber !== 'string' ||
    typeof value.placedAtIso !== 'string' ||
    typeof value.total !== 'number' ||
    !Number.isFinite(value.total) ||
    typeof value.subtotal !== 'number' ||
    typeof value.shippingCost !== 'number' ||
    (value.currency !== 'USD' && value.currency !== 'INR' && value.currency !== 'EUR') ||
    !Array.isArray(value.items) ||
    !isRecord(value.address) ||
    typeof value.address.fullName !== 'string' ||
    typeof value.address.email !== 'string' ||
    typeof value.address.phone !== 'string' ||
    typeof value.address.street !== 'string' ||
    typeof value.address.city !== 'string' ||
    typeof value.address.postalCode !== 'string' ||
    typeof value.address.country !== 'string' ||
    typeof value.paymentMethod !== 'string' ||
    typeof value.gatewayLabel !== 'string' ||
    typeof value.trackingCode !== 'string'
  ) {
    return false;
  }

  return value.items.every(
    (item) =>
      isRecord(item) &&
      typeof item.productId === 'string' &&
      typeof item.name === 'string' &&
      typeof item.quantity === 'number' &&
      Number.isInteger(item.quantity) &&
      typeof item.unitPrice === 'number' &&
      typeof item.lineTotal === 'number' &&
      Number.isFinite(item.lineTotal) &&
      (item.size === undefined || typeof item.size === 'string') &&
      (item.sizeLabel === undefined || typeof item.sizeLabel === 'string')
  );
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return character;
    }
  });
}

function formatAmount(amount: number, currency: CurrencyCode): string {
  const locale = currency === 'INR' ? 'en-IN' : currency === 'EUR' ? 'en-IE' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
}

export function buildAdminOrderEmail(
  order: OrderConfirmation,
  customerName: string,
  customerEmail: string
): { subject: string; text: string; html: string } {
  const escape = escapeHtml;
  const itemsText = order.items
    .map((item) => `- ${item.name}${item.size ? ` · ${item.sizeLabel ?? 'Size'} ${item.size}` : ''} × ${item.quantity}: ${formatAmount(item.lineTotal, order.currency)}`)
    .join('\n');
  const itemRows = order.items
    .map(
      (item) =>
        `<tr><td style="padding:8px;border-bottom:1px solid #e7e2d8">${escape(item.name)}${item.size ? ` · ${escape(item.sizeLabel ?? 'Size')} ${escape(item.size)}` : ''} × ${item.quantity}</td><td style="padding:8px;border-bottom:1px solid #e7e2d8;text-align:right">${escape(formatAmount(item.lineTotal, order.currency))}</td></tr>`
    )
    .join('');
  const address = order.address;
  const addressLines = [
    address.street,
    address.city,
    address.postalCode,
    address.country,
  ].filter((line): line is string => typeof line === 'string' && line.length > 0);
  const shippingAddressText = addressLines.join(', ');
  const shippingAddressHtml = addressLines.map(escape).join('<br>');
  const total = formatAmount(order.total, order.currency);

  return {
    subject: `New paid order ${order.orderNumber}`,
    text: [
      `New paid order ${order.orderNumber}`,
      `Customer: ${customerName} (${customerEmail})`,
      `Phone: ${address.phone}`,
      `Shipping address: ${shippingAddressText}`,
      '',
      'Items:',
      itemsText,
      '',
      `Total: ${total}`,
    ].join('\n'),
    html: `<div style="font-family:Arial,sans-serif;color:#1d1d1f;line-height:1.5"><h1>New paid order ${escape(order.orderNumber)}</h1><p><strong>Customer:</strong> ${escape(customerName)} (${escape(customerEmail)})<br><strong>Phone:</strong> ${escape(address.phone)}<br><strong>Shipping address:</strong><br>${shippingAddressHtml}</p><table style="border-collapse:collapse;width:100%;max-width:640px"><thead><tr><th style="padding:8px;text-align:left;border-bottom:1px solid #e7e2d8">Item</th><th style="padding:8px;text-align:right;border-bottom:1px solid #e7e2d8">Amount</th></tr></thead><tbody>${itemRows}</tbody><tfoot><tr><th style="padding:8px;text-align:left">Total</th><th style="padding:8px;text-align:right">${escape(total)}</th></tr></tfoot></table></div>`,
  };
}

async function persistNotificationFailure(
  database: Pool,
  orderId: string,
  message: string
): Promise<void> {
  await database.query(
    `update public.store_orders
     set admin_notification_status = 'failed',
         admin_notification_error = $2
     where id = $1 and admin_notification_status <> 'sent'`,
    [orderId, message.slice(0, 500)]
  );
}

export async function notifyAdminsOfPaidOrder(
  orderId: string
): Promise<AdminOrderNotificationResult> {
  const database = getStoreDatabasePool();
  if (!database) {
    return { status: 'failed', message: 'The order database is not configured.' };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ADMIN_NOTIFICATION_FROM;
  let order: NotificationOrderRow | undefined;
  let recipients: string[] = [];
  let ownerEmail: string | undefined;
  let client: PoolClient;
  try {
    client = await database.connect();
  } catch (cause) {
    console.error('Could not connect to prepare admin order notification:', cause);
    return { status: 'failed', message: 'Could not prepare the order notification.' };
  }

  try {
    await client.query('begin');
    const orderResult = await client.query<NotificationOrderRow>(
      `select order_number, customer_name, customer_email, currency, order_data,
              payment_status, admin_notification_status, admin_notification_attempted_at
       from public.store_orders
       where id = $1
       for update`,
      [orderId]
    );
    order = orderResult.rows[0];
    if (!order) {
      await client.query('commit');
      return { status: 'failed', message: 'The order was not found.' };
    }
    if (order.payment_status !== 'paid') {
      await client.query('commit');
      return { status: 'not_paid', message: 'Only paid orders can trigger notifications.' };
    }
    if (order.admin_notification_status === 'sent') {
      await client.query('commit');
      return { status: 'sent' };
    }
    if (
      order.admin_notification_status === 'sending' &&
      order.admin_notification_attempted_at &&
      Date.now() - new Date(order.admin_notification_attempted_at).getTime() < SENDING_LEASE_MS
    ) {
      await client.query('commit');
      return { status: 'sending', message: 'An order email is already being sent.' };
    }

    const recipientResult = await client.query<{ email: string; is_owner: boolean }>(
      `select email, is_owner
       from public.catalog_admins
       order by is_owner desc, email`
    );
    recipients = recipientResult.rows.map((row) => row.email);
    ownerEmail = recipientResult.rows.find((row) => row.is_owner)?.email;
    if (!ownerEmail) {
      const message = 'No database-designated admin owner is configured.';
      await client.query(
        `update public.store_orders
         set admin_notification_status = 'failed',
             admin_notification_error = $2,
             admin_notification_attempted_at = now()
         where id = $1`,
        [orderId, message]
      );
      await client.query('commit');
      return { status: 'failed', message };
    }

    if (!apiKey || !from) {
      const message = 'Set RESEND_API_KEY and ADMIN_NOTIFICATION_FROM to enable order emails.';
      await client.query(
        `update public.store_orders
         set admin_notification_status = 'failed',
             admin_notification_error = $2,
             admin_notification_attempted_at = now()
         where id = $1`,
        [orderId, message]
      );
      await client.query('commit');
      return { status: 'failed', message };
    }

    await client.query(
      `update public.store_orders
       set admin_notification_status = 'sending',
           admin_notification_error = null,
           admin_notification_attempted_at = now()
       where id = $1`,
      [orderId]
    );
    await client.query('commit');
  } catch (cause) {
    try {
      await client.query('rollback');
    } catch (rollbackError) {
      console.error('Could not roll back admin order notification claim:', rollbackError);
    }
    console.error('Could not prepare admin order notification:', cause);
    return { status: 'failed', message: 'Could not prepare the order notification.' };
  } finally {
    client.release();
  }

  if (!order) {
    return { status: 'failed', message: 'Could not load the paid order.' };
  }
  if (!ownerEmail) {
    return { status: 'failed', message: 'No database-designated admin owner is configured.' };
  }

  if (!isOrderConfirmation(order.order_data)) {
    const message = 'The saved order details are invalid; the email was not sent.';
    try {
      await persistNotificationFailure(database, orderId, message);
    } catch (cause) {
      console.error(`Could not save the invalid-order email status for ${orderId}:`, cause);
    }
    return { status: 'failed', message };
  }

  const email = buildAdminOrderEmail(order.order_data, order.customer_name, order.customer_email);
  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `paid-order-${orderId}`,
      },
      body: JSON.stringify({
        from,
        to: [ownerEmail],
        bcc: recipients.filter((recipient) => recipient !== ownerEmail),
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
    });
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      const providerMessage =
        isRecord(payload) && isRecord(payload.error) && typeof payload.error.message === 'string'
          ? payload.error.message
          : `Resend returned HTTP ${response.status}.`;
      throw new Error(providerMessage);
    }

    await database.query(
      `update public.store_orders
       set admin_notification_status = 'sent',
           admin_notification_error = null,
           admin_notification_sent_at = now()
       where id = $1`,
      [orderId]
    );
    return { status: 'sent' };
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message : 'The email provider could not send the notification.';
    console.error(`Admin order email failed for ${orderId}:`, message);
    try {
      await persistNotificationFailure(database, orderId, message);
    } catch (persistenceError) {
      console.error(`Could not save the email failure status for ${orderId}:`, persistenceError);
    }
    return { status: 'failed', message };
  }
}
