import { query } from "../db";
import type { ReviewProduct } from "../products";
import type { NormalizedReview } from "./types";

type ProductRow = {
  id: string;
  last_synced_at: Date | null;
};

export async function upsertProduct(product: ReviewProduct, name?: string) {
  const result = await query<ProductRow>(
    `
      INSERT INTO products (source, source_product_id, name, url, updated_at)
      VALUES ($1, $2, $3, $4, NOW())
      ON CONFLICT (source, source_product_id)
      DO UPDATE SET
        name = EXCLUDED.name,
        url = EXCLUDED.url,
        updated_at = NOW()
      RETURNING id, last_synced_at
    `,
    [product.source, product.sourceProductId, name ?? product.name, product.url],
  );

  return result.rows[0];
}

export function shouldSkipRecentlySynced(
  lastSyncedAt: Date | null,
  freshnessMinutes: number,
) {
  if (!lastSyncedAt) {
    return false;
  }

  const ageMs = Date.now() - lastSyncedAt.getTime();
  return ageMs < freshnessMinutes * 60_000;
}

export async function insertReviews(productId: string, reviews: NormalizedReview[]) {
  let insertedCount = 0;
  let skippedCount = 0;

  for (const review of reviews) {
    const result = await query<{ inserted: boolean }>(
      `
        INSERT INTO reviews (
          product_id,
          source,
          source_review_id,
          rating,
          title,
          body,
          author,
          review_date,
          review_url,
          raw_payload,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
        ON CONFLICT (source, source_review_id)
        DO NOTHING
        RETURNING TRUE AS inserted
      `,
      [
        productId,
        review.source,
        review.sourceReviewId,
        review.rating,
        review.title,
        review.body,
        review.author,
        review.reviewDate,
        review.reviewUrl,
        review.rawPayload,
      ],
    );

    if (result.rowCount === 1) {
      insertedCount += 1;
    } else {
      skippedCount += 1;
    }
  }

  return { insertedCount, skippedCount };
}

export async function markProductSynced(productId: string) {
  await query("UPDATE products SET last_synced_at = NOW(), updated_at = NOW() WHERE id = $1", [
    productId,
  ]);
}

export type ReviewListItem = {
  id: string;
  rating: string;
  title: string | null;
  body: string;
  author: string;
  review_date: string;
  source: string;
  review_url: string | null;
  product_name: string;
  product_url: string;
  fetched_at: string;
};

export type ReviewFilters = {
  limit?: number;
  minRating?: number;
  source?: string;
  search?: string;
};

export async function getLatestReviews(filters: ReviewFilters = {}) {
  const values: unknown[] = [];
  const where: string[] = [];
  const limit = filters.limit ?? 20;

  if (filters.minRating !== undefined) {
    values.push(filters.minRating);
    where.push(`reviews.rating >= $${values.length}`);
  }

  if (filters.source) {
    values.push(filters.source);
    where.push(`reviews.source = $${values.length}`);
  }

  if (filters.search) {
    values.push(`%${filters.search}%`);
    where.push(`(
      reviews.title ILIKE $${values.length}
      OR reviews.body ILIKE $${values.length}
      OR reviews.author ILIKE $${values.length}
      OR products.name ILIKE $${values.length}
    )`);
  }

  values.push(limit);

  const result = await query<ReviewListItem>(
    `
      SELECT
        reviews.id::text,
        reviews.rating::text,
        reviews.title,
        reviews.body,
        reviews.author,
        reviews.review_date::text,
        reviews.source,
        reviews.review_url,
        products.name AS product_name,
        products.url AS product_url,
        reviews.fetched_at::text
      FROM reviews
      JOIN products ON products.id = reviews.product_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY reviews.review_date DESC, reviews.id DESC
      LIMIT $${values.length}
    `,
    values,
  );

  return result.rows;
}
