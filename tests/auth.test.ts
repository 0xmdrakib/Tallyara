import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authOptions, isApprovedGoogleProfile } from '../lib/auth';

const ownerEmail = 'owner@gmail.com';
const profile = { sub: 'google-subject', email: 'Owner@gmail.com', email_verified: true };

test('only the approved verified Google account can open the workspace', () => {
  assert.equal(isApprovedGoogleProfile(profile, ownerEmail), true);
  assert.equal(isApprovedGoogleProfile({ ...profile, email_verified: 'true' }, ownerEmail), false);
  assert.equal(isApprovedGoogleProfile({ ...profile, email: 'unapproved@gmail.com' }, ownerEmail), false);
  assert.equal(isApprovedGoogleProfile({ ...profile, sub: '' }, ownerEmail), false);
  assert.equal(isApprovedGoogleProfile({ ...profile, email: 'owner@example.org' }, 'owner@example.org'), false);
  assert.equal(isApprovedGoogleProfile({ ...profile, email: 'owner@example.org', hd: 'example.org' }, 'owner@example.org'), true);
});

test('session requires the approved login, an opaque subject, and an unexpired hard limit', async () => {
  const options = authOptions({
    clientId: 'local-test-client', clientSecret: 'local-test-client-secret',
    secret: 'local-test-only-0123456789-0123456789', ownerEmail,
    url: new URL('https://example.test'),
  });
  const storedSession = { expires: '2027-01-01T00:00:00Z' };
  const tokens = [
    { sub: 'google-subject', ownerEmail, signedInUntil: Date.now() / 1000 + 10 },
    { sub: 'google-subject', ownerEmail, signedInUntil: Date.now() / 1000 - 10 },
    { sub: 'google-subject', ownerEmail: 'unapproved@gmail.com', signedInUntil: Date.now() / 1000 + 10 },
  ];
  const sessionCallback = options.callbacks!.session!;
  const check = (token: (typeof tokens)[number]) =>
    sessionCallback({
      session: storedSession, token,
      user: { id: 'google-subject', email: ownerEmail, emailVerified: new Date() },
      newSession: undefined, trigger: 'update',
    });
  assert.deepEqual(await check(tokens[0]), { ...storedSession, user: { id: 'google-subject' } });
  assert.deepEqual(await check(tokens[1]), storedSession);
  assert.deepEqual(await check(tokens[2]), storedSession);
});
