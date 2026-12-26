<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/d059ce80-d038-497e-9f6d-634e8d1112c5

## Run Locally

**Prerequisites:**  Node.js

1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`.
   Create Razorpay API keys in the Razorpay Dashboard. Use test-mode keys while developing.
3. Run the app (the Express API and Vite development server start together):
   `npm run dev`

In production, build the frontend with `npm run build` and start the Express server with `npm start`.
The server serves the built app and handles Razorpay order creation and payment verification.
Enable the currencies and payment methods you intend to offer in your Razorpay account; availability
depends on your account and Razorpay configuration.

## Project structure

- `src/components/` contains shared storefront UI.
- `src/features/admin/` contains the admin screen, protected admin API logic, and its tests.
- `src/features/orders/` contains paid-order email notifications and tests.
- `src/data/` contains product and policy data; `src/utils/` contains shared catalog, checkout,
  database, and authentication logic.
- `api/` contains Vercel function adapters; `server.ts` contains the Express server.
- `supabase/migrations/` contains database schema changes; `scripts/` contains catalog/media tasks.

Run `npm test` for the test suite and `npm run lint` for TypeScript validation.

## Deploy to Vercel

Import `Sunnyhaebak/REMIX_LOOM` into Vercel. The Vercel configuration builds the Vite app to `dist`
and deploys Razorpay order creation and payment verification as serverless functions under `/api`.
Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `DATABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` in the
Vercel project settings for Preview and Production before accepting payments. Configure
`RESEND_API_KEY` and `ADMIN_NOTIFICATION_FROM` to enable paid-order emails;
`ADMIN_NOTIFICATION_FROM` must be a sender verified with Resend. Do not prefix server-only
credentials with `VITE_`.

## Customer accounts and database

The storefront uses Supabase Auth for verified-email sign-in and Supabase Postgres for profiles,
saved addresses, and paid orders. Guest checkout remains available; a customer can see guest orders
after signing in with the same verified email address.

1. Create a Supabase project.
2. Apply `supabase/migrations/20261216000000_initial_store_schema.sql` and then
   `supabase/migrations/20261226000000_catalog_and_media_storage.sql` and
   `supabase/migrations/20261226120000_catalog_admins_and_apparel_weights.sql` and
   `supabase/migrations/20261226130000_admin_order_notifications.sql` and
   `supabase/migrations/20261226140000_database_admin_owner_role.sql` and
`supabase/migrations/20261226150000_product_size_options.sql` and
`supabase/migrations/20261226160000_admin_superusers_and_apparel_size_labels.sql` using the
Supabase CLI or SQL Editor.
   For a new deployment, insert the first verified owner directly into `catalog_admins` with
`is_owner = true`. The migration removes the single-owner restriction; every admin added through
the admin screen is a superuser.
3. In Supabase Auth URL Configuration, set the production Site URL to
   `https://remix-loom.vercel.app` and add it, plus `http://localhost:3000`, to the allowed redirect
URLs. Add the `/admin` redirect URLs for both origins. Keep email confirmation enabled. Set the
optional server-only `ADMIN_SITE_URL` to your production site origin if it differs from the
default; local development defaults to `http://localhost:3000`.
4. The default Supabase email template sends a sign-in link. To use the numeric code field too, edit
   the email template to include Supabase's `{{ .Token }}` value.
5. In Supabase's **Connect** dialog, copy the **Transaction pooler** connection string and set its
   database password. Use that URI as `DATABASE_URL` in `.env.local` and in Vercel. Do not use the
   direct database connection URI for Vercel serverless functions.
6. Add these variables to `.env.local` for local development and to Vercel for Production and
   Preview:

   - `DATABASE_URL` (server-only pooled Postgres connection)
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only; needed for catalog sync and admin image uploads)
   - `RESEND_API_KEY` and `ADMIN_NOTIFICATION_FROM` (server-only; paid-order emails to the owner and approved admins)
   - `ADMIN_SITE_URL` (optional server-only origin used for admin password setup and invitation links)

   The `VITE_` values are public client configuration. `DATABASE_URL` is server-only; never prefix it
   with `VITE_` or expose it in browser code. Server-side order queries use the connection URL, while
   Supabase Auth continues to verify customer sessions with the public Supabase key.
7. Run `npm run sync:media` locally to upload `src/assets/images/` to the public `store-media` bucket
   and synchronize product and image records. Pants, Shirts, and Jackets are active; other product
   categories remain hidden while their Coming Soon sections are displayed.
8. Visit `/admin` to manage the catalog and review paid purchases. Admins sign in with an
   email/password; **Send password setup link** emails a Supabase recovery link only to an address
   already present in `catalog_admins`. Adding an admin sends a Supabase invitation/setup email.
   Every admin added through this screen is a superuser who can add or remove other superusers;
   signed-in users cannot remove themselves or the last superuser. The first verified superuser is
   provisioned directly in the database; no admin email is hard-coded in application source. The
   admin link is not shown in public navigation, and server-side authorization protects all admin
   APIs. Product additions are separate database records, and each product can be shown or hidden.
   Pants use waist sizes; shirts and jackets use garment sizes. Superusers can edit each product's
   options and availability, which controls which options buyers can select. Chosen sizes are saved
   with checkout, order history, and admin purchase notifications.
   Captured purchases trigger email notifications to all superusers; failed notices can be retried
   from the admin purchase list.
9. Redeploy after setting Vercel variables. Account sign-in requires the public Supabase client
   variables; checkout fails closed until `DATABASE_URL` is configured, rather than taking payment
   without storing its order.

The migration enables row-level security: customers can manage only their own profile and saved
addresses, and read orders only after verifying the email used at checkout. Existing browser-local
demo data is not migrated. After a guest checkout, customers can sign in with the checkout email to
see that order in their history and manage delivery addresses. Contact the store at
`sunnyhaebak@gmail.com` or `+917989751340`; the site also indicates that chat support is coming
soon. Product photos use a blend mode to integrate white studio backgrounds with the storefront.
Razorpay card details are never stored by this app.
