import { Pool, type QueryResultRow } from "pg";

declare global {
  var reviewDashPool: Pool | undefined;
}

function getConnectionString() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is required. See .env.example for setup.");
  }

  return connectionString;
}

export function getPool() {
  if (!globalThis.reviewDashPool) {
    globalThis.reviewDashPool = new Pool({
      connectionString: getConnectionString(),
      max: 5,
      idleTimeoutMillis: 30_000,
    });
  }

  return globalThis.reviewDashPool;
}

export async function query<T extends QueryResultRow>(
  text: string,
  values: unknown[] = [],
) {
  return getPool().query<T>(text, values);
}
