import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";

function resolveConnectionString(): string {
  return (
    process.env.DATABASE_URL_POOLED?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    ""
  );
}

export function isDatabaseConfigured(): boolean {
  return resolveConnectionString().length > 0;
}

function shouldUseSsl(connStr: string): boolean {
  if (!connStr) return false;
  if (/sslmode=disable/i.test(connStr)) return false;
  if (
    /neon\.tech|supabase\.co|supabase\.com|amazonaws\.com|vercel-storage|sslmode=require/i.test(
      connStr,
    )
  ) {
    return true;
  }
  return !/localhost|127\.0\.0\.1/i.test(connStr);
}

let _pool: Pool | null = null;
let _poolUrl = "";

/**
 * Lazy PostgreSQL Pool singleton (build-time safe: never connects when DATABASE_URL is unset).
 * Uses @vercel/functions attachDatabasePool so idle connections flush cleanly on serverless suspend.
 */
export function getDbPool(): Pool {
  const connStr = resolveConnectionString();
  if (!connStr) {
    throw new Error("DATABASE_URL is not configured.");
  }
  if (!_pool || _poolUrl !== connStr) {
    _pool = new Pool({
      connectionString: connStr,
      max: 10,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 8_000,
      ssl: shouldUseSsl(connStr) ? { rejectUnauthorized: false } : undefined,
    });
    attachDatabasePool(_pool);
    _poolUrl = connStr;
  }
  return _pool;
}

export async function pingDatabase(): Promise<boolean> {
  if (!isDatabaseConfigured()) return false;
  try {
    const pool = getDbPool();
    await pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
