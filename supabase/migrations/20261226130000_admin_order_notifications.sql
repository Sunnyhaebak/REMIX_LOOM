alter table public.store_orders
  add column if not exists admin_notification_status text not null default 'not_sent'
    check (admin_notification_status in ('not_sent', 'sending', 'sent', 'failed')),
  add column if not exists admin_notification_error text,
  add column if not exists admin_notification_attempted_at timestamptz,
  add column if not exists admin_notification_sent_at timestamptz;

create index if not exists store_orders_paid_admin_notifications_idx
  on public.store_orders (paid_at desc)
  where payment_status = 'paid';
