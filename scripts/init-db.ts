import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { getPool } from "../src/lib/db";

async function main() {
  const schemaPath = path.join(process.cwd(), "db", "schema.sql");
  const schema = await fs.readFile(schemaPath, "utf8");
  const pool = getPool();

  await pool.query(schema);
  await pool.end();

  console.log("Database schema is ready.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
