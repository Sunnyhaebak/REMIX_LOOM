-- Allow password-authenticated customers to read orders directly linked to
-- their own auth.uid() while still requiring a verified email to claim guest
-- orders solely by matching customer_email.
drop policy if exists "Customers can read their verified-email orders" on public.store_orders;
create policy "Customers can read their verified-email orders"
  on public.store_orders for select to authenticated
  using (
    customer_user_id = (select auth.uid())
    or (
      public.current_verified_email() is not null
      and lower(customer_email) = (select public.current_verified_email())
    )
  );
