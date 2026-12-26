import type { Session } from '@supabase/supabase-js';
import type {
  AddressTag,
  CustomerSession,
  OrderConfirmation,
  SavedAddress,
  ShippingAddress,
} from './storeLogic.js';
import { supabase } from './supabaseClient.js';

interface CustomerData {
  customer: CustomerSession;
  addresses: SavedAddress[];
  orders: OrderConfirmation[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseAddress(value: unknown): ShippingAddress {
  if (
    !isRecord(value) ||
    typeof value.fullName !== 'string' ||
    typeof value.email !== 'string' ||
    typeof value.phone !== 'string' ||
    typeof value.street !== 'string' ||
    typeof value.city !== 'string' ||
    typeof value.postalCode !== 'string' ||
    typeof value.country !== 'string'
  ) {
    throw new Error('A saved delivery address has an invalid format.');
  }

  return {
    fullName: value.fullName,
    email: value.email,
    phone: value.phone,
    street: value.street,
    city: value.city,
    postalCode: value.postalCode,
    country: value.country,
  };
}

function parseOrderConfirmation(value: unknown): OrderConfirmation {
  if (
    !isRecord(value) ||
    typeof value.orderNumber !== 'string' ||
    typeof value.placedAtIso !== 'string' ||
    (value.currency !== 'USD' && value.currency !== 'INR' && value.currency !== 'EUR') ||
    !Array.isArray(value.items) ||
    typeof value.subtotal !== 'number' ||
    typeof value.shippingCost !== 'number' ||
    typeof value.total !== 'number' ||
    typeof value.gatewayLabel !== 'string' ||
    typeof value.trackingCode !== 'string'
  ) {
    throw new Error('A saved order has an invalid format.');
  }

  const address = parseAddress(value.address);
  if (value.paymentMethod !== 'razorpay') {
    throw new Error('A saved order has an unsupported payment method.');
  }

  const items = value.items.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.productId !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.quantity !== 'number' ||
      typeof item.unitPrice !== 'number' ||
      typeof item.lineTotal !== 'number' ||
      (item.size !== undefined && typeof item.size !== 'string') ||
      (item.sizeLabel !== undefined && typeof item.sizeLabel !== 'string')
    ) {
      throw new Error('A saved order contains an invalid item.');
    }
    return {
      productId: item.productId,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
      ...(typeof item.size === 'string' ? { size: item.size } : {}),
      ...(typeof item.sizeLabel === 'string' ? { sizeLabel: item.sizeLabel } : {}),
    };
  });

  return {
    orderNumber: value.orderNumber,
    placedAtIso: value.placedAtIso,
    currency: value.currency,
    items,
    subtotal: value.subtotal,
    shippingCost: value.shippingCost,
    total: value.total,
    address,
    paymentMethod: value.paymentMethod,
    gatewayLabel: value.gatewayLabel,
    trackingCode: value.trackingCode,
  };
}

function parseAddressTag(value: unknown): AddressTag {
  if (value === 'Home' || value === 'Work' || value === 'Other') return value;
  throw new Error('A saved address has an invalid label.');
}

export async function loadCustomerData(session: Session): Promise<CustomerData> {
  if (!supabase) {
    throw new Error('Customer accounts are not configured.');
  }

  const [profileResult, addressResult, orderResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('full_name')
      .eq('id', session.user.id)
      .maybeSingle(),
    supabase
      .from('saved_addresses')
      .select('id, label, address')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('store_orders')
      .select('order_data')
      .eq('payment_status', 'paid')
      .order('created_at', { ascending: false }),
  ]);

  const queryError = profileResult.error ?? addressResult.error ?? orderResult.error;
  if (queryError) {
    throw new Error(`Could not load your account data: ${queryError.message}`);
  }

  const email = session.user.email;
  if (!email) {
    throw new Error('The signed-in account does not have a verified email.');
  }
  const profileName = profileResult.data?.full_name;
  const metadataName = session.user.user_metadata.full_name;
  const name =
    (typeof profileName === 'string' && profileName.trim()) ||
    (typeof metadataName === 'string' && metadataName.trim()) ||
    email;

  return {
    customer: { id: session.user.id, email, name },
    addresses: (addressResult.data ?? []).map((row) => ({
      id: row.id,
      label: parseAddressTag(row.label),
      address: parseAddress(row.address),
    })),
    orders: (orderResult.data ?? []).map((row) =>
      parseOrderConfirmation(row.order_data)
    ),
  };
}

export async function saveCustomerAddress(
  userId: string,
  label: AddressTag,
  address: ShippingAddress
): Promise<SavedAddress> {
  if (!supabase) {
    throw new Error('Customer accounts are not configured.');
  }

  const { data, error } = await supabase
    .from('saved_addresses')
    .upsert(
      { user_id: userId, label, address },
      { onConflict: 'user_id,label' }
    )
    .select('id')
    .single();

  if (error) {
    throw new Error(`Could not save your address: ${error.message}`);
  }
  if (!data) {
    throw new Error('The database did not return the saved address.');
  }

  return { id: data.id, label, address };
}
