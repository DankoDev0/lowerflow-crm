import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { disconnectPrisma, getPrisma } from '../src/db.js';

const databaseUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('TEST_DATABASE_URL or DATABASE_URL is required to run API smoke tests.');
  console.error('Example: TEST_DATABASE_URL="postgresql://lowerflow:lowerflow@localhost:5432/lowerflow?schema=public" npm test');
  process.exit(1);
}

process.env.DATABASE_URL = databaseUrl;
process.env.TOKEN_SECRET = process.env.TOKEN_SECRET || 'test-secret';

execFileSync('npx', ['prisma', 'migrate', 'deploy'], { stdio: 'inherit' });
execFileSync('npx', ['prisma', 'db', 'seed'], { stdio: 'inherit' });

const prisma = getPrisma();
const { createServer } = await import('../src/server.js');

const server = createServer();

await new Promise((resolve) => server.listen(0, resolve));

const baseUrl = `http://127.0.0.1:${server.address().port}`;

async function request(pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => null);

  return { response, data };
}

try {
  await prisma.webhookLog.deleteMany({ where: { lead: { email: 'smoke@example.com' } } });
  await prisma.incomingLog.deleteMany({ where: { payload: { path: ['email'], equals: 'smoke@example.com' } } });
  await prisma.lead.deleteMany({ where: { email: 'smoke@example.com' } });

  const unauthorized = await request('/api/dashboard');
  assert.equal(unauthorized.response.status, 401);

  const invalidJson = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad-json',
  });
  assert.equal(invalidJson.status, 400);

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'demo@lowerflow.dev',
      password: 'demo1234',
    }),
  });
  assert.equal(login.response.status, 200);
  assert.ok(login.data.token);

  const authHeaders = { Authorization: `Bearer ${login.data.token}` };

  const invalidWebhook = await request('/api/webhooks', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ name: 'Bad endpoint', url: 'ftp://example.com/hook' }),
  });
  assert.equal(invalidWebhook.response.status, 400);

  const webhook = await request('/api/webhooks', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'Smoke endpoint',
      url: 'https://example.com/webhooks/lowerflow',
      isActive: false,
    }),
  });
  assert.equal(webhook.response.status, 201);
  assert.equal(webhook.data.webhook.isActive, false);

  const toggledWebhook = await request(`/api/webhooks/${webhook.data.webhook.id}`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ isActive: true }),
  });
  assert.equal(toggledWebhook.response.status, 200);
  assert.equal(toggledWebhook.data.webhook.isActive, true);

  await request(`/api/webhooks/${webhook.data.webhook.id}`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ isActive: false }),
  });

  const lead = await request('/api/public/leads', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Smoke Client',
      company: 'LowerFlow Test',
      email: 'smoke@example.com',
      phone: '+7 900 000-00-00',
      budget: 120000,
      message: 'API smoke test',
    }),
  });
  assert.equal(lead.response.status, 201);
  assert.equal(lead.data.lead.email, 'smoke@example.com');

  const dashboard = await request('/api/dashboard', { headers: authHeaders });
  assert.equal(dashboard.response.status, 200);
  assert.ok(dashboard.data.totalLeads >= 3);

  await prisma.webhookEndpoint.delete({ where: { id: webhook.data.webhook.id } });

  console.log('API smoke tests passed');
} finally {
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  await disconnectPrisma();
}
