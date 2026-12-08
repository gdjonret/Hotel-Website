const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../app');

test('homepage renders with hardened headers and one title', async () => {
  const response = await request(app).get('/').expect(200);
  assert.match(response.headers['content-security-policy'], /default-src 'self'/);
  assert.equal(response.headers['x-powered-by'], undefined);
  assert.equal((response.text.match(/<title>/g) || []).length, 1);
  assert.match(response.text, /rel="canonical" href="https:\/\/hotelleprocess.com\/"/);
});

test('unknown browser page renders a branded 404', async () => {
  const response = await request(app).get('/does-not-exist').set('Accept', 'text/html').expect(404);
  assert.match(response.text, /Page introuvable/);
});

test('booking proxy exposes create only', async () => {
  await request(app).get('/api/bookings').expect(404);
  await request(app).delete('/api/bookings/1').expect(404);
});

test('booking creation requires validated data and an idempotency key', async () => {
  const response = await request(app).post('/api/bookings').send({}).expect(400);
  assert.equal(response.body.error, 'Validation failed');
  assert.ok(response.body.details.some(item => item.field === 'idempotency-key'));
});

test('admin page is hidden when credentials are not configured', async () => {
  await request(app).get('/admin/room-types').expect(404);
});

test('cross-site mutations are rejected', async () => {
  await request(app).post('/contact').set('Origin', 'https://attacker.example').send({}).expect(403);
});
