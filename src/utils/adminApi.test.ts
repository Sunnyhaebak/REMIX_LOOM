import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAdminApiRequest } from './adminApi.js';

test('catalog admin endpoints require a verified signed-in session', async () => {
  const result = await handleAdminApiRequest(
    'GET',
    '/api/admin/products',
    undefined,
    undefined
  );

  assert.equal(result.status, 401);
  assert.equal(result.body.error, 'Sign in to access the admin workspace.');
});

test('admin product creation cannot be requested without authentication', async () => {
  const result = await handleAdminApiRequest(
    'POST',
    '/api/admin/products',
    undefined,
    {
      name: 'Unauthorized product',
      line: 'jacket',
    }
  );

  assert.equal(result.status, 401);
});
