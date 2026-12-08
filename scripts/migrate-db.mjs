import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { loadEnvFile } from 'node:process';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { databaseConnection } from '../db/connection.mjs';

for (const filename of ['.env.local', '.env']) {
  if (existsSync(filename)) loadEnvFile(filename);
}

const grantRuntime = process.argv.includes('--grant-runtime');
const connection = databaseConnection(process.env.DATABASE_URL_UNPOOLED?.trim() || process.env.DATABASE_URL);
if (!connection || connection.neonPooler) {
  console.error('Set DATABASE_URL_UNPOOLED to a direct PostgreSQL connection string for the database owner.');
  process.exit(1);
}

const pool = new Pool({
  connectionString: connection.connectionString,
  enableChannelBinding: connection.enableChannelBinding,
  max: 1,
  connectionTimeoutMillis: 10_000,
  statement_timeout: 120_000,
});
try {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1::bigint)', [84653001]);
    await migrate(drizzle(client), { migrationsFolder: 'drizzle/postgres' });
    if (grantRuntime) {
      const grants = await readFile(new URL('../db/runtime-role.sql', import.meta.url), 'utf8');
      await client.query(grants);
      console.log('Tallyara runtime permissions applied.');
    }
  } finally {
    try {
      await client.query('SELECT pg_advisory_unlock($1::bigint)', [84653001]);
    } finally {
      client.release();
    }
  }
  console.log('Tallyara PostgreSQL migrations are up to date.');
} catch (error) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
  console.error('PostgreSQL migration failed' + (code ? ' (' + code + ').' : '.'));
  if (grantRuntime && code === 'P0001' && error instanceof Error) console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
