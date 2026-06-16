import * as cheerio from "cheerio";
import crypto from "node:crypto";
import type { AnyNode } from "domhandler";
import { normalizedReviewSchema, type FetchReviewsResult } from "./types";
import type { ReviewProduct } from "../products";

const MONTHS: Record<string, number> = {
  january: 0,
  february: 1,
  march: 2,
  april: 3,
  may: 4,
  june: 5,
  july: 6,
  august: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11,
};

function compactText(value: string | undefined) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function toIsoDate(value: string) {
  const normalized = compactText(value).toLowerCase();
  const match = normalized.match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/);

  if (match) {
    const [, day, monthName, year] = match;
    const month = MONTHS[monthName];

    if (month !== undefined) {
      return new Date(Date.UTC(Number(year), month, Number(day)))
        .toISOString()
        .slice(0, 10);
    }
  }

  const parsed = new Date(value);
  if (!Number.isNaN(parsed.valueOf())) {
    return parsed.toISOString().slice(0, 10);
  }

  return null;
}

function ratingFromText(value: string) {
  const match = value.match(/([0-5](?:\.\d)?)/);
  return match ? Number(match[1]) : null;
}

function textFromFirst(item: cheerio.Cheerio<AnyNode>, selectors: string[]) {
  for (const selector of selectors) {
    const value = compactText(item.find(selector).first().text());

    if (value) {
      return value;
    }
  }

  return "";
}

function cleanReviewTitle(value: string) {
  return value
    .replace(/^[0-5](?:\.\d)?\s+out of\s+[0-5]\s+stars\s*/i, "")
    .trim();
}

function stableReviewId(product: ReviewProduct, parts: string[]) {
  return crypto
    .createHash("sha256")
    .update([product.source, product.sourceProductId, ...parts].join("|"))
    .digest("hex");
}

async function fetchWithTimeout(url: string, timeoutMs: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "accept-language": "en-IN,en;q=0.9",
        "user-agent":
          "Mozilla/5.0 (compatible; ReviewDash/1.0; internal analytics)",
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchAmazonReviews(
  product: ReviewProduct,
): Promise<FetchReviewsResult> {
  const timeoutMs = Number(process.env.FETCH_TIMEOUT_MS ?? 15_000);
  const response = await fetchWithTimeout(product.url, timeoutMs);

  if (!response.ok) {
    throw new Error(
      `Amazon returned ${response.status} ${response.statusText} for ${product.url}`,
    );
  }

  const html = await response.text();
  const $ = cheerio.load(html);
  const productName = compactText($("#productTitle").first().text());
  const warnings: string[] = [];
  const reviews = $('[data-hook="review"], .review')
    .toArray()
    .map((element) => {
      const item = $(element);
      const rawTitle = textFromFirst(item, [
        '[data-hook="review-title"]',
        '[data-hook="reviewTitle"]',
        ".review-title",
      ]);
      const title = cleanReviewTitle(rawTitle);
      const body =
        textFromFirst(item, [
          '[data-hook="review-body"]',
          '[data-hook="reviewRichContentContainer"]',
          '[data-hook="review-collapsed"]',
          '[data-hook="review-expanded"]',
          '[data-hook="reviewText"]',
          '[data-hook="reviewTextContainer"]',
          ".review-text",
          ".reviewText",
        ]) || title;
      const author =
        compactText(
          item.find(".a-profile-name, .review-byline").first().text(),
        ) || "Unknown reviewer";
      const dateText = compactText(
        item.find('[data-hook="review-date"], .review-date').first().text(),
      );
      const reviewDate = toIsoDate(dateText);
      const rating = ratingFromText(
        compactText(
          item.find('[data-hook="review-star-rating"], .review-rating')
            .first()
            .text(),
        ),
      );
      const link = item.find('[data-hook="review-title"], .review-title').attr("href");
      const reviewUrl = link
        ? new URL(link, response.url).toString()
        : null;
      const sourceReviewId =
        item.attr("id") ||
        stableReviewId(product, [author, dateText, title, body.slice(0, 120)]);

      const candidate = {
        source: product.source,
        sourceProductId: product.sourceProductId,
        sourceReviewId,
        rating,
        title: title || null,
        body,
        author,
        reviewDate,
        reviewUrl,
        rawPayload: {
          dateText,
          productUrl: product.url,
          resolvedUrl: response.url,
        },
      };

      const parsed = normalizedReviewSchema.safeParse(candidate);

      if (!parsed.success) {
        warnings.push(
          `Skipped malformed review for ${product.sourceProductId}: ${parsed.error.issues
            .map((issue) => issue.path.join("."))
            .join(", ")}`,
        );
        return null;
      }

      return parsed.data;
    })
    .filter((review) => review !== null);

  if (reviews.length === 0) {
    warnings.push(
      `No reviews found for ${product.sourceProductId}. The store page may have changed, hidden reviews, or rate-limited the request.`,
    );
  }

  return {
    productName: productName || undefined,
    reviews,
    warnings,
  };
}
