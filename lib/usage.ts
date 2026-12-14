import { sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { HttpError } from './server';

const limits = { bytes: 32 * 1024, apps: 25, funnels: 40 };
type Database = ReturnType<typeof getDb>;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

// Count UTF-8 JSON payloads, excluding the internal owner ID and transient cache.
export async function workspaceUsage(owner: string, db: Database | Transaction = getDb()) {
  const { rows: [usage] } = await db.execute<{ bytes: number; apps: number; funnels: number }>(sql`
    WITH records AS (
      SELECT 'app' AS kind, to_jsonb(a) - 'owner' AS value FROM apps a WHERE owner = ${owner}
      UNION ALL
      SELECT 'funnel', to_jsonb(f) - 'owner' FROM saved_funnels f WHERE owner = ${owner}
      UNION ALL
      SELECT 'settings', to_jsonb(s) - 'owner' FROM workspace_settings s WHERE owner = ${owner}
    )
    SELECT coalesce(sum(octet_length(value::text)), 0)::int AS bytes,
           (count(*) FILTER (WHERE kind = 'app'))::int AS apps,
           (count(*) FILTER (WHERE kind = 'funnel'))::int AS funnels
    FROM records
  `);
  return { ...usage, limits };
}

export async function saveWithinQuota<T>(owner: string, write: (tx: Transaction) => Promise<T>) {
  return getDb().transaction(async tx => {
    // Serialize quota checks for one account across all server instances.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${owner}, 0))`);
    const before = await workspaceUsage(owner, tx);
    const result = await write(tx);
    const after = await workspaceUsage(owner, tx);
    if (after.apps > limits.apps && after.apps > before.apps) {
      throw new HttpError(409, 'This account has reached its 25-app limit. Edit an existing app or restore an archived app.');
    }
    if (after.funnels > limits.funnels && after.funnels > before.funnels) {
      throw new HttpError(409, 'This account has reached its 40-funnel limit.');
    }
    if (after.bytes > limits.bytes && after.bytes > before.bytes) {
      throw new HttpError(409, 'Workspace storage is full. Shorten saved descriptions or names to free space.');
    }
    return result;
  });
}
