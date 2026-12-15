import type { FunctionRequest, FunctionResponse } from '../vercelTypes';
import { verifyRazorpayPayment } from '../../src/utils/razorpayApi.js';

export default async function handler(
  req: FunctionRequest,
  res: FunctionResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const result = await verifyRazorpayPayment(req.body);
  res.status(result.status).json(result.body);
}
