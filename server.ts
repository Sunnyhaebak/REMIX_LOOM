import { readFileSync } from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import {
  createRazorpayOrder,
  handleRazorpayWebhook,
  verifyRazorpayPayment,
} from './src/utils/razorpayApi.js';
import { handleAdminApiRequest } from './src/features/admin/adminApi.js';

dotenv.config({ path: ['.env.local', '.env'] });

const app = express();
const port = Number(process.env.PORT || 3000);
const distPath = path.resolve(process.cwd(), 'dist');
const isProduction =
  process.env.NODE_ENV === 'production' || process.argv.includes('--production');

app.post(
  '/api/razorpay/webhook',
  express.raw({ type: 'application/json', limit: '256kb' }),
  async (req: Request, res: Response) => {
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    const signature = req.headers['x-razorpay-signature'];
    const result = await handleRazorpayWebhook(
      rawBody,
      Array.isArray(signature) ? signature[0] : signature
    );
    res.status(result.status).json(result.body);
  }
);
app.use('/api/admin', express.json({ limit: '5mb' }));
app.use(express.json({ limit: '16kb' }));

app.all('/api/admin/*', async (req: Request, res: Response) => {
  const result = await handleAdminApiRequest(
    req.method,
    req.originalUrl,
    req.headers.authorization,
    req.body
  );
  res.status(result.status).json(result.body);
});

app.post('/api/razorpay/orders', async (req: Request, res: Response) => {
  const result = await createRazorpayOrder(req.body, req.headers.authorization);
  res.status(result.status).json(result.body);
});

app.post('/api/razorpay/verify', async (req: Request, res: Response) => {
  const result = await verifyRazorpayPayment(req.body);
  res.status(result.status).json(result.body);
});

async function startServer(): Promise<void> {
  if (isProduction) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      try {
        const template = readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (error) {
        vite.ssrFixStacktrace(error as Error);
        next(error);
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Storefront listening on http://localhost:${port}`);
  });
}

startServer().catch((error: unknown) => {
  console.error('Unable to start the storefront server:', error);
  process.exitCode = 1;
});
