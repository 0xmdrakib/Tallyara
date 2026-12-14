import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scopedApps, trackingId } from '../lib/tracking';

test('identical slugs and copied public IDs cannot read another account’s events', () => {
  const foreign = trackingId('google:first', 'swap');
  const local = trackingId('google:second', 'swap');
  const scope = scopedApps('google:second', ['swap', foreign]);
  assert.equal(scope.resolve(local), 'swap');
  assert.equal(scope.resolve('swap'), undefined);
  assert.equal(scope.resolve(foreign), undefined);
  assert.equal(scope.filter.includes(foreign), false);
  assert.ok(scope.filter.includes(local));
  assert.equal(scopedApps('google:first', []).filter, '1 = 0');
});
