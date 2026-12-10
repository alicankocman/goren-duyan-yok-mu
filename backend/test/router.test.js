import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.TABLE_NAME = 'test'; process.env.AWS_REGION = 'eu-central-1';
const { handler } = await import('../src/index.js');
const { validatePostInput } = await import('../src/lib/validate.js');

test('bilinmeyen rota 404 döner', async () => {
  const r = await handler({ routeKey: 'GET /yok', requestContext: { http: { method: 'GET' } } });
  assert.equal(r.statusCode, 404);
});

test('girişsiz ilan oluşturma 401 döner', async () => {
  const r = await handler({ routeKey: 'POST /posts', body: '{}', requestContext: { http: { method: 'POST' } } });
  assert.equal(r.statusCode, 401);
});

test('bozuk JSON 400 döner', async () => {
  const r = await handler({ routeKey: 'POST /posts', body: '{x', requestContext: { http: { method: 'POST' } } });
  assert.equal(r.statusCode, 400);
});

test('ilan doğrulaması eksik alanları yakalar', () => {
  assert.throws(() => validatePostInput({ type: 'kayip' }), (e) => e.status === 422 && Boolean(e.details.title && e.details.city));
  const ok = validatePostInput({ type: 'kayip', category: 'evcil-hayvan', title: 'Kedimiz kayıp', description: 'Tekir', city: 'İstanbul', reward: '500' });
  assert.equal(ok.reward, 500);
});
