import type { FunctionRequest, FunctionResponse } from './vercelTypes';
import { handleAdminApiRequest } from '../src/features/admin/adminApi.js';

function resolveAdminRequestPath(rawUrl: string | undefined): string {
  const url = new URL(rawUrl || '/api/admin', 'http://localhost');
  const forwardedSegments = url.searchParams.getAll('__path');
  if (forwardedSegments.length > 0) {
    const cleanPath = forwardedSegments
      .flatMap((value) => value.split('/'))
      .filter(Boolean)
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    url.searchParams.delete('__path');
    const query = url.searchParams.toString();
    return `/api/admin${cleanPath ? `/${cleanPath}` : ''}${query ? `?${query}` : ''}`;
  }
  return `${url.pathname}${url.search}`;
}

export default async function handler(
  req: FunctionRequest,
  res: FunctionResponse
): Promise<void> {
  const result = await handleAdminApiRequest(
    req.method ?? 'GET',
    resolveAdminRequestPath(req.url),
    typeof req.headers.authorization === 'string'
      ? req.headers.authorization
      : undefined,
    req.body
  );
  res.status(result.status).json(result.body);
}
