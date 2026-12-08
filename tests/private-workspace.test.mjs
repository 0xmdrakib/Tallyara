import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from 'next-auth/jwt';

const base = process.env.TALLYARA_TEST_URL;
const secret = process.env.NEXTAUTH_SECRET;
const email = process.env.TALLYARA_OWNER_EMAIL;
if (!base || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !secret || !email || !process.env.DATABASE_URL) {
  throw new Error('Run workspace tests against the isolated loopback server with test-only credentials.');
}

const cookieName = 'next-auth.session-token';
const ownerCookie = async (ownerEmail = email, signedInUntil = Date.now() / 1000 + 300) => (
  cookieName + '=' + await encode({
    secret, maxAge: 300, token: { sub: 'workspace-integration-test', ownerEmail, signedInUntil },
  })
);
async function request(path, { method = 'GET', body, cookie } = {}) {
  return fetch(base + path, {
    method,
    headers: {
      Origin: base,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
const sampleApp = {
  id: 'tallyara-qa-app', name: 'Workspace Integration Test', domain: 'https://qa.example',
  category: 'Utility', color: '#157b72', chainId: 8453, description: '', builderCode: '', archived: false,
};

test('Google is available only at the configured callback origin', async () => {
  const response = await request('/api/auth/providers');
  assert.equal(response.status, 200);
  const providers = await response.json();
  assert.deepEqual(Object.keys(providers), ['google']);
  assert.equal(providers.google.callbackUrl, base + '/api/auth/callback/google');
  const unauthorized = await fetch(base + '/api/auth/signin/google', {
    method: 'POST',
    headers: { Origin: 'https://example.org' },
  });
  assert.equal(unauthorized.status, 403);
});

test('private workspace requires a valid, current owner session', async () => {
  for (const cookie of [undefined, cookieName + '=invalid', await ownerCookie('someone@gmail.com'), await ownerCookie(email, Date.now() / 1000 - 1)]) {
    const config = await (await request('/api/config', { cookie })).json();
    assert.equal(config.signInAvailable, true);
    assert.equal(config.authenticated, false);
    assert.deepEqual(config.apps, []);
  }
  const cookie = await ownerCookie();
  const response = await request('/api/config', { cookie });
  assert.match(response.headers.get('cache-control'), /private, no-store/);
  const config = await response.json();
  assert.equal(config.authenticated, true);
  assert.equal(config.storageReady, true);
  assert.equal(config.connection.configured, false);
  const session = await (await request('/api/auth/session', { cookie })).json();
  assert.equal(session.user.id, 'workspace-integration-test');
  assert.equal('email' in session.user, false);
});

test('an owner can register, edit and archive an app, and save settings and a funnel', async () => {
  const cookie = await ownerCookie();
  const write = (path, method, body) => request(path, { method, body, cookie });
  assert.equal((await write('/api/apps', 'POST', sampleApp)).status, 201);
  assert.equal((await write('/api/apps', 'POST', sampleApp)).status, 409);
  assert.equal((await write('/api/apps', 'PATCH', { ...sampleApp, archived: true })).status, 200);
  const settings = { name: 'Private QA workspace', projectId: '', publicKey: '', region: 'eu', defaultDays: 7 };
  assert.equal((await write('/api/settings', 'PUT', settings)).status, 200);
  const funnel = { name: 'Connect to transaction', steps: ['wallet_connected', 'tx_confirmed'], windowHours: 24, appId: sampleApp.id };
  assert.equal((await write('/api/funnels', 'POST', funnel)).status, 201);
  const journeys = await (await request('/api/funnels', { cookie })).json();
  assert.ok(journeys.some((item) => JSON.stringify(item.steps) === JSON.stringify(funnel.steps)));
  const config = await (await request('/api/config', { cookie })).json();
  assert.equal(config.apps.find((app) => app.id === sampleApp.id)?.archived, true);
  assert.deepEqual(config.settings, settings);
  assert.equal((await write('/api/apps', 'PATCH', sampleApp)).status, 200);
  assert.equal((await request('/api/analytics', { cookie })).status, 409);
  assert.deepEqual(await (await request('/api/funnels')).json(), []);
});
