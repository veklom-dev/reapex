import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

let pool: Pool | undefined;
let db: NodePgDatabase<typeof schema> | undefined;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function isDatabaseConfigured(): boolean {
  return !isBrowser() && Boolean(process.env.DATABASE_URL?.trim());
}

export function assertDbConfiguredInProduction(): void {
  if (!isBrowser() && process.env.NODE_ENV === "production" && !process.env.DATABASE_URL?.trim()) {
    throw new Error("DATABASE_URL is required in production for ABIDE Postgres persistence.");
  }
}

export function getPool(): Pool {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL is not configured.");
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL
    });
  }
  return pool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!db) {
    try {
      db = drizzle(getPool(), { schema });
    } catch {
      console.warn("[AI Studio] Database not connected — using mock");
      const noOp = {
        findMany: async () => [],
        findFirst: async () => null,
        findUnique: async () => null,
        create: async (d: any) => d?.data ?? {},
        update: async (d: any) => d?.data ?? {},
        delete: async () => ({})
      };
      db = new Proxy({} as NodePgDatabase<typeof schema>, {
        get: (_, prop) =>
          prop === "query"
            ? new Proxy({}, { get: () => noOp })
            : async () => []
      });
    }
  }
  return db;
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
    db = undefined;
  }
}
