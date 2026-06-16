import "dotenv/config";
import { getPool } from "../src/lib/db";
import { syncReviews } from "../src/lib/reviews/sync";

async function main() {
  const force = process.argv.includes("--force");
  const summary = await syncReviews({ force });

  console.log(
    `Sync ${summary.status}: ${summary.insertedCount} inserted, ${summary.skippedCount} skipped, ${summary.fetchedCount} fetched.`,
  );

  for (const error of summary.errors) {
    console.warn(error);
  }

  await getPool().end();

  if (summary.status === "failed") {
    process.exitCode = 1;
  }
}

main().catch(async (error) => {
  console.error(error);
  await getPool().end();
  process.exitCode = 1;
});
