import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import { databaseConnection } from "./connection.mjs";

let pool: Pool | undefined;

export function hasDatabaseConfig() {
  return databaseConnection(process.env.DATABASE_URL) !== null;
}

export function getDb() {
  if (!pool) {
    const connection = databaseConnection(process.env.DATABASE_URL);
    if (!connection) throw new Error("Database connection is not configured.");

    pool = new Pool({
      connectionString: connection.connectionString,
      enableChannelBinding: connection.enableChannelBinding,
      max: 3,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
      query_timeout: 12_000,
    });
    pool.on("error", () => console.error("[tallyara-db] Idle connection closed unexpectedly."));
    if (process.env.VERCEL) attachDatabasePool(pool);
  }
  return drizzle(pool, { schema });
}
