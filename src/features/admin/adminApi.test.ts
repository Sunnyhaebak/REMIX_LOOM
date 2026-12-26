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

test('paid purchases are not visible without an authorized session', async () => {
  const result = await handleAdminApiRequest(
    'GET',
    '/api/admin/orders',
    undefined,
    undefined
  );

  assert.equal(result.status, 401);
});

test('product sizes cannot be edited without an authorized session', async () => {
  const result = await handleAdminApiRequest(
    'PATCH',
    '/api/admin/products/product-id',
    undefined,
    { size: 'L' }
  );

  assert.equal(result.status, 401);
});

test('product availability cannot be changed without an authorized session', async () => {
  const result = await handleAdminApiRequest(
    'PATCH',
    '/api/admin/products/product-id/status',
    undefined,
    { isActive: false }
  );

  assert.equal(result.status, 401);
});

test('admin access-link rejects malformed addresses before database access', async () => {
  const result = await handleAdminApiRequest(
    'POST',
    '/api/admin/access-link',
    undefined,
    { email: 'not-an-email' }
  );

  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'Enter a valid admin email address.');
});

test('product details cannot be edited or deleted without an authorized session', async () => {
  const editResult = await handleAdminApiRequest(
    'PUT',
    '/api/admin/products/product-id',
    undefined,
    { name: 'Updated name' }
  );
  assert.equal(editResult.status, 401);

  const deleteResult = await handleAdminApiRequest(
    'DELETE',
    '/api/admin/products/product-id',
    undefined,
    undefined
  );
  assert.equal(deleteResult.status, 401);
});
