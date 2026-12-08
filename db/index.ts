import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

let pool: Pool | undefined;

export function hasDatabaseConfig() {
  return !!process.env.DATABASE_URL?.trim();
}

export function getDb() {
  if (!hasDatabaseConfig()) {
    throw new Error("Database connection is not configured.");
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 10000,
    });
    if (process.env.VERCEL) attachDatabasePool(pool);
  }
  return drizzle(pool, { schema });
}
