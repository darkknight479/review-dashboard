import { REVIEW_PRODUCTS } from "../products";
import { fetchAmazonReviews } from "./amazon";
import {
  insertReviews,
  markProductSynced,
  shouldSkipRecentlySynced,
  upsertProduct,
} from "./repository";
import { query } from "../db";

export type SyncSummary = {
  runId: string;
  status: "success" | "partial" | "failed";
  fetchedCount: number;
  insertedCount: number;
  skippedCount: number;
  errors: string[];
};

async function startRun() {
  const result = await query<{ id: string }>(
    "INSERT INTO sync_runs (source, status) VALUES ($1, $2) RETURNING id",
    ["amazon_in", "success"],
  );

  return result.rows[0].id;
}

async function finishRun(summary: SyncSummary) {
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
      summary.runId,
      summary.status,
      summary.fetchedCount,
      summary.insertedCount,
      summary.skippedCount,
      summary.errors.length ? summary.errors.join("\n") : null,
    ],
  );
}

export async function syncReviews(options: { force?: boolean } = {}) {
  const freshnessMinutes = Number(process.env.SYNC_FRESHNESS_MINUTES ?? 60);
  const summary: SyncSummary = {
    runId: await startRun(),
    status: "success",
    fetchedCount: 0,
    insertedCount: 0,
    skippedCount: 0,
    errors: [],
  };

  for (const product of REVIEW_PRODUCTS) {
    try {
      const productRow = await upsertProduct(product);

      if (
        !options.force &&
        shouldSkipRecentlySynced(productRow.last_synced_at, freshnessMinutes)
      ) {
        summary.skippedCount += 1;
        continue;
      }

      const result = await fetchAmazonReviews(product);
      const refreshedProduct = await upsertProduct(product, result.productName);
      const inserted = await insertReviews(refreshedProduct.id, result.reviews);

      await markProductSynced(refreshedProduct.id);

      summary.fetchedCount += result.reviews.length;
      summary.insertedCount += inserted.insertedCount;
      summary.skippedCount += inserted.skippedCount;
      summary.errors.push(...result.warnings);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      summary.errors.push(`${product.sourceProductId}: ${message}`);
    }
  }

  summary.status =
    summary.errors.length === REVIEW_PRODUCTS.length
      ? "failed"
      : summary.errors.length
        ? "partial"
        : "success";

  await finishRun(summary);

  return summary;
}
