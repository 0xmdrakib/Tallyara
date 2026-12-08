import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

for (const filename of ['.env.local', '.env']) {
  if (existsSync(filename)) loadEnvFile(filename);
}

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString) {
  console.error('Set DATABASE_URL for the PostgreSQL database before running migrations.');
  process.exit(1);
}

const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10000 });
try {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1::bigint)', [84653001]);
    await migrate(drizzle(client), { migrationsFolder: 'drizzle/postgres' });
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
  process.exitCode = 1;
} finally {
  await pool.end();
}
