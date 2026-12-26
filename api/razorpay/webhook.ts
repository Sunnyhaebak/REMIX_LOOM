import type { FunctionRequest, FunctionResponse } from '../vercelTypes';
import { handleRazorpayWebhook } from '../../src/utils/razorpayApi.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

function readRawBody(req: FunctionRequest): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on('data', (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buffer.length;
      if (totalBytes > 256 * 1024) {
        reject(new Error('Webhook payload too large.'));
        return;
      }
      chunks.push(buffer);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(
  req: FunctionRequest,
  res: FunctionResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  let rawBody: Buffer;
  try {
    rawBody = await readRawBody(req);
  } catch {
    res.status(413).json({ error: 'Webhook payload is too large or unreadable.' });
    return;
  }

  const signatureHeader = req.headers['x-razorpay-signature'];
  const signature = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  const result = await handleRazorpayWebhook(rawBody, signature);
  res.status(result.status).json(result.body);
}
