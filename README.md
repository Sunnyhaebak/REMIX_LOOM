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
   `supabase/migrations/20261226150000_product_size_options.sql` using the Supabase CLI or SQL Editor.
   For a new deployment, insert the first verified owner directly into `catalog_admins` with
   `is_owner = true`; the partial unique index prevents creating a second owner.
3. In Supabase Auth URL Configuration, set the production Site URL to
   `https://remix-loom.vercel.app` and add it, plus `http://localhost:3000`, to the allowed redirect
   URLs. Add the `/admin` redirect URLs for both origins. Keep email confirmation enabled.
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

   The `VITE_` values are public client configuration. `DATABASE_URL` is server-only; never prefix it
   with `VITE_` or expose it in browser code. Server-side order queries use the connection URL, while
   Supabase Auth continues to verify customer sessions with the public Supabase key.
7. Run `npm run sync:media` locally to upload `src/assets/images/` to the public `store-media` bucket
   and synchronize product and image records. Pants, Shirts, and Jackets are active; other product
   categories remain hidden while their Coming Soon sections are displayed.
8. Visit `/admin` to manage the catalog and review paid purchases. Admins sign in with an email/password and can reset it with
   **Forgot password?** The database account stored with `is_owner = true` in `catalog_admins` can
   grant or revoke additional admin access; added admins first need a verified Supabase account.
   The first verified owner is provisioned directly in the database after applying the owner-role
   migration; the owner address is not hard-coded in application source. The admin link is not shown
   in public navigation, and server-side authorization still protects all admin APIs. Product
   additions are separate database records; apparel sizes can be edited from the catalog list.
   Pants, shirts, and jackets support custom size/fit options with per-option availability controls.
   Buyers select an available option before adding apparel to the bag; the selection is saved with
   checkout, order history, and admin purchase notifications.
   Captured purchases trigger email notifications to the owner and approved admins; failed notices
   can be retried from the admin purchase list.
9. Redeploy after setting Vercel variables. Account sign-in requires the public Supabase client
   variables; checkout fails closed until `DATABASE_URL` is configured, rather than taking payment
   without storing its order.

The migration enables row-level security: customers can manage only their own profile and saved
addresses, and read orders only after verifying the email used at checkout. Existing browser-local
demo data is not migrated. Razorpay card details are never stored by this app.
