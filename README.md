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

## Deploy to Vercel

Import `Sunnyhaebak/REMIX_LOOM` into Vercel. The Vercel configuration builds the Vite app to `dist`
and deploys Razorpay order creation and payment verification as serverless functions under `/api`.
Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in the Vercel project settings for Preview and
Production before accepting payments. Do not prefix these server-only credentials with `VITE_`.
