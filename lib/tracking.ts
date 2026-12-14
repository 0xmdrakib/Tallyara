import { createHash } from 'node:crypto';

// Public SDK identifiers are stable across auth key rotations. Never accept a
// tracking ID as a query selector, even if it looks like a valid local slug.
export function trackingId(owner: string, slug: string) {
  return 'ta-' + createHash('sha256').update(JSON.stringify([owner, slug])).digest('hex').slice(0, 32);
}

export function scopedApps(owner: string, slugs: string[]) {
  const ids = new Map(slugs.map(slug => [trackingId(owner, slug), slug]));
  return {
    filter: ids.size ? `properties.app_id IN (${Array.from(ids.keys(), id => `'${id}'`).join(',')})` : '1 = 0',
    resolve: (value: unknown) => typeof value === 'string' ? ids.get(value) : undefined,
  };
}
