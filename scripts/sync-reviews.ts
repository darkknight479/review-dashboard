import { getPool, query } from "../src/lib/db";
import { REVIEW_PRODUCTS } from "../src/lib/products";
import { fetchAmazonReviews } from "../src/lib/reviews/amazon";
import {
  insertReviews,
  markProductSynced,
  shouldSkipRecentlySynced,
  upsertProduct,
} from "../src/lib/reviews/repository";

async function startRun() {
  const result = await query<{ id: string }>(
    "INSERT INTO sync_runs (source, status) VALUES ($1, $2) RETURNING id",
    ["amazon_in", "success"],
  );

  return result.rows[0].id;
}

async function finishRun(
  id: string,
  status: "success" | "partial" | "failed",
  totals: {
    fetchedCount: number;
    insertedCount: number;
    skippedCount: number;
    errors: string[];
  },
) {
  await query(
    `
      UPDATE sync_runs
      SET status = $2,
        fetched_count = $3,
        inserted_count = $4,
        skipped_count = $5,
        error_message = $6,
        finished_at = NOW()
      WHERE id = $1
    `,
    [
      id,
      status,
      totals.fetchedCount,
      totals.insertedCount,
      totals.skippedCount,
      totals.errors.length ? totals.errors.join("\n") : null,
    ],
  );
}

async function main() {
  const force = process.argv.includes("--force");
  const freshnessMinutes = Number(process.env.SYNC_FRESHNESS_MINUTES ?? 60);
  const runId = await startRun();
  const totals = {
    fetchedCount: 0,
    insertedCount: 0,
    skippedCount: 0,
    errors: [] as string[],
  };

  for (const product of REVIEW_PRODUCTS) {
    try {
      const productRow = await upsertProduct(product);

      if (
        !force &&
        shouldSkipRecentlySynced(productRow.last_synced_at, freshnessMinutes)
      ) {
        totals.skippedCount += 1;
        console.log(
          `Skipped ${product.sourceProductId}; synced within ${freshnessMinutes} minutes.`,
        );
        continue;
      }

      const result = await fetchAmazonReviews(product);
      const refreshedProduct = await upsertProduct(product, result.productName);
      const inserted = await insertReviews(refreshedProduct.id, result.reviews);

      await markProductSynced(refreshedProduct.id);

      totals.fetchedCount += result.reviews.length;
      totals.insertedCount += inserted.insertedCount;
      totals.skippedCount += inserted.skippedCount;
      totals.errors.push(...result.warnings);

      console.log(
        `Synced ${product.sourceProductId}: ${inserted.insertedCount} inserted, ${inserted.skippedCount} duplicates.`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      totals.errors.push(`${product.sourceProductId}: ${message}`);
      console.error(`Failed ${product.sourceProductId}: ${message}`);
    }
  }

  const status =
    totals.errors.length === REVIEW_PRODUCTS.length
      ? "failed"
      : totals.errors.length
        ? "partial"
        : "success";

  await finishRun(runId, status, totals);
  await getPool().end();

  if (status === "failed") {
    process.exitCode = 1;
  }
}

main().catch(async (error) => {
  console.error(error);
  await getPool().end();
  process.exitCode = 1;
});
