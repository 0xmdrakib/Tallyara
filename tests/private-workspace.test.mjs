import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from 'next-auth/jwt';
import { Pool } from 'pg';

const base = process.env.TALLYARA_TEST_URL;
const secret = process.env.NEXTAUTH_SECRET;
const email = process.env.TALLYARA_OWNER_EMAIL;
const databaseUrl = process.env.DATABASE_URL;
if (!base || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !secret || !email ||
    !databaseUrl || new URL(databaseUrl).hostname !== '127.0.0.1') {
  throw new Error('Run workspace tests against the isolated loopback server with test-only credentials.');
}

const cookieName = 'next-auth.session-token';
const ownerCookie = async (ownerEmail = email, signedInUntil = Date.now() / 1000 + 300, subject = 'workspace-integration-test') => (
  cookieName + '=' + await encode({
    secret,
    maxAge: 300,
    token: { sub: subject, ownerEmail, signedInUntil },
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
  const repeated = await Promise.all([
    write('/api/apps', 'POST', sampleApp),
    write('/api/apps', 'POST', sampleApp),
  ]);
  assert.deepEqual(repeated.map(response => response.status).sort(), [201, 409]);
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
  const otherOwner = await ownerCookie(email, undefined, 'another-test-owner');
  const isolated = await (await request('/api/config', { cookie: otherOwner })).json();
  assert.equal(isolated.authenticated, true);
  assert.deepEqual(isolated.apps, []);
  assert.deepEqual(await (await request('/api/funnels', { cookie: otherOwner })).json(), []);
});

test('the PostgreSQL runtime login has application permissions and no schema administration', async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    const { rows: [access] } = await pool.query(`
      SELECT current_user AS role,
        has_schema_privilege(current_user, 'public', 'CREATE') AS create_public,
        has_database_privilege(current_user, current_database(), 'CREATE') AS create_schema,
        has_table_privilege(current_user, 'public.apps', 'DELETE') AS delete_apps,
        has_table_privilege(current_user, 'public.query_cache', 'DELETE') AS prune_cache,
        current_setting('statement_timeout') AS statement_timeout
    `);
    assert.deepEqual(access, {
      role: 'tallyara_app', create_public: false, create_schema: false, delete_apps: false,
      prune_cache: true, statement_timeout: '8s',
    });
  } finally {
    await pool.end();
  }
});

test('workspace writes share an atomic per-owner quota and recover after the window', async () => {
  const subject = 'workspace-quota-test';
  const owner = 'google:' + subject;
  const cookie = await ownerCookie(email, undefined, subject);
  const invalidWrite = (path, method) => request(path, { method, body: {}, cookie });
  const requests = Array.from({ length: 24 }, (_, i) => i % 2
    ? invalidWrite('/api/apps', 'POST')
    : invalidWrite('/api/funnels', 'POST'));
  const responses = await Promise.all(requests);
  assert.equal(responses.filter(response => response.status === 400).length, 20);
  const limited = responses.filter(response => response.status === 429);
  assert.equal(limited.length, 4);
  assert.ok(limited.every(response => response.headers.get('retry-after') === '60'));

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    await pool.query("UPDATE public.request_limits SET reset_at = now() - interval '1 second' WHERE owner = $1 AND scope = 'write'", [owner]);
  } finally {
    await pool.end();
  }
  assert.equal((await invalidWrite('/api/settings', 'PUT')).status, 400);
});
