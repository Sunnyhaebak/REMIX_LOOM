import type { FunctionRequest, FunctionResponse } from '../vercelTypes';
import { handleAdminApiRequest } from '../../src/utils/adminApi.js';

export default async function handler(
  req: FunctionRequest,
  res: FunctionResponse
): Promise<void> {
  const result = await handleAdminApiRequest(
    req.method ?? 'GET',
    req.url ?? '/api/admin',
    typeof req.headers.authorization === 'string'
      ? req.headers.authorization
      : undefined,
    req.body
  );
  res.status(result.status).json(result.body);
}
