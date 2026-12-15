import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { cleanProperties, safeError } from '../packages/sdk/src/privacy';
import type { PostHog } from './fake-posthog';
await build({ entryPoints: ['packages/sdk/src/index.ts'], bundle: true, platform: 'node', format: 'esm', outfile: 'outputs/test-sdk.mjs', alias: { 'posthog-js': path.resolve('tests/fake-posthog.ts') } });
const sdk: typeof import('../packages/sdk/src/index') = await import(pathToFileURL(path.resolve('outputs/test-sdk.mjs')).href);
const global = globalThis as typeof globalThis & { tallyaraTestClients: PostHog[] };
let sequence = 0;
function create(extra: Record<string, unknown> = {}) { const tracker = sdk.createTallyara({ appId: `test-app-${sequence++}`, projectKey: 'phc_test_public', ...extra }); return { tracker, client: global.tallyaraTestClients.at(-1)! }; }
const address = '0x' + 'A'.repeat(40); const hash = ('0x' + 'b'.repeat(64)) as `0x${string}`;
test('SSR creates a no-op tracker without touching the browser', () => { const tracker = sdk.createTallyara({ appId: 'ssr-app', projectKey: 'phc_test' }); assert.equal(tracker.isEnabled(), false); tracker.identifyWallet(address); });
test('browser setup skips initialization when key is absent', () => { Object.defineProperty(globalThis, 'window', { value: { location: { origin: 'https://app.example', search: '?utm_source=farcaster&email=secret@example.com' } }, configurable: true }); Object.defineProperty(globalThis, 'document', { value: { referrer: 'https://source.example/private?email=secret@example.com' }, configurable: true }); assert.equal(sdk.createTallyara({ appId: 'no-key' }).isEnabled(), false); });
test('initialization is idempotent per app and app_opened is captured once', () => { const { tracker, client } = create({ appId: 'once-app' }); assert.equal(sdk.createTallyara({ appId: 'once-app', projectKey: 'phc_test_public' }), tracker); tracker.appOpened(); assert.equal(client.events.filter(e => e.event === 'app_opened').length, 1); });
test('privacy filtering preserves ingestion token and drops sensitive payloads', () => { const { tracker, client } = create(); tracker.track('form_submitted', { form_id: 'contact_form', email: 'private@example.com', name: 'Private Name', payment_details: 'anything' }); const e = client.events.at(-1)!; assert.equal(e.properties.token, 'phc_test_public'); assert.equal(e.properties.$current_url, 'https://app.example'); assert.equal(e.$set, undefined); assert.equal(e.properties.email, undefined); assert.equal(e.properties.name, undefined); assert.equal(e.properties.$elements, undefined); });
test('wallet identification is lowercase and duplicate effects do not recapture', () => { const { tracker, client } = create(); tracker.identifyWallet(address, 'Coinbase Wallet', 8453); tracker.identifyWallet(address); assert.deepEqual(client.identified, [address.toLowerCase()]); assert.equal(client.events.filter(e => e.event === 'wallet_connected').length, 1); assert.equal(client.events.find(e => e.event === '$identify')?.properties.$anon_distinct_id, 'anonymous-test'); });
test('account switching and disconnect reset user identity', () => { const { tracker, client } = create(); tracker.identifyWallet(address); tracker.identifyWallet('0x' + 'c'.repeat(40)); tracker.disconnectWallet(); assert.equal(client.resets, 2); assert.match(client.get_distinct_id(), /anonymous/); });
test('a different persisted wallet resets before identifying the new wallet', () => { const { tracker, client } = create(); client.distinctId = '0x' + 'c'.repeat(40); tracker.identifyWallet(address); assert.equal(client.resets, 1); });
test('a successful transaction captures submitted then confirmed', async () => { const { tracker, client } = create(); await tracker.trackTransaction({ action: 'swap', submit: async () => hash, waitForReceipt: async () => ({ status: 'success', transactionHash: hash }) }); assert.deepEqual(client.events.filter(e => e.event.startsWith('tx_')).map(e => e.event), ['tx_submitted', 'tx_confirmed']); });
test('a rejected transaction captures only one sanitized failure', async () => { const { tracker, client } = create(); await assert.rejects(tracker.trackTransaction({ action: 'mint', submit: async () => { throw Object.assign(new Error('rejected by private@example.com'), { code: 4001 }); }, waitForReceipt: async () => ({ status: 'success' }) })); const rows = client.events.filter(e => e.event.startsWith('tx_')); assert.equal(rows.length, 1); assert.equal(rows[0].event, 'tx_failed'); assert.equal(rows[0].properties.error_message, 'User rejected the request'); });
test('a reverted receipt never captures confirmed and emits one failure', async () => { const { tracker, client } = create(); await assert.rejects(tracker.trackTransaction({ action: 'deposit', submit: async () => hash, waitForReceipt: async () => ({ status: 'reverted', transactionHash: hash }) })); assert.deepEqual(client.events.filter(e => e.event.startsWith('tx_')).map(e => e.event), ['tx_submitted', 'tx_failed']); });
test('confirmation exceptions are captured and rethrown', async () => { const { tracker, client } = create(); await assert.rejects(tracker.trackTransaction({ action: 'stake', submit: async () => hash, waitForReceipt: async () => { throw new Error('Network fetch failed'); } })); assert.equal(client.events.at(-1)?.properties.error_message, 'Network error'); });
test('consent prevents events until opt-in and stops them after opt-out', () => { const { tracker, client } = create({ requireConsent: true }); assert.equal(client.events.length, 0); tracker.optIn(); assert.equal(client.events.length, 1); tracker.optOut(); tracker.track('form_submitted', { form_id: 'contact' }); assert.equal(client.events.length, 1); });
test('custom safe metadata can be enabled, sensitive keys cannot', () => { const p = cleanProperties({ feature_id: 'export', email: 'test@example.com', arbitrary: 'no', error_message: 'Private Name' }, new Set(['feature_id', 'email', 'error_message'])); assert.deepEqual(p, { feature_id: 'export' }); });
test('unknown errors never disclose raw exception messages', () => { assert.equal(safeError(new Error('private@example.com government identifier')), 'Transaction request failed'); });

test('off-chain events exclude chain metadata, wallets and contract actions',()=>{
  const {tracker,client}=create({offchain:true,chainId:8453,builderCode:'bc_demo'});
  tracker.identifyWallet(address);
  tracker.transactionSubmitted('mint',hash);
  tracker.track('tx_failed');
  tracker.interaction('swap','pool','contract');
  tracker.track('$pageview',{chain_id:8453,connector:'wallet'});
  tracker.formSubmitted('newsletter');
  assert.deepEqual(client.identified,[]);
  assert.deepEqual(client.events.map(e=>e.event),['app_opened','$pageview','form_submitted']);
  for (const e of client.events) for(const key of ['chain_id','builder_code','connector','tx_hash']) assert.equal(e.properties[key],undefined);
});
test('Base transactions include the configured builder code',()=>{
  const {tracker,client}=create({chainId:8453,builderCode:'bc_12345678'});
  tracker.transactionSubmitted('swap',hash);
  assert.equal(client.events.at(-1)?.properties.builder_code,'bc_12345678');
});

test('site analytics accepts public pageviews without profile, query or private routes',()=>{
  Object.assign(window.location,{pathname:'/sign-in'});
  const {tracker,client}=create({publicSiteOnly:true,offchain:true});
  tracker.track('$pageview',{name:'Private',email:'user@example.test',utm_campaign:'private'});
  const props=client.events.at(-1)!.properties;
  assert.equal(props.$current_url,'https://app.example/sign-in');
  for(const field of ['name','email','utm_campaign']) assert.equal(props[field],undefined);
  Object.assign(window.location,{pathname:'/dashboard'});
  tracker.track('$pageview');
  assert.equal(client.events.length,2);
});
