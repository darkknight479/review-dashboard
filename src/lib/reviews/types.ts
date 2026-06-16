import { z } from "zod";

export const normalizedReviewSchema = z.object({
  source: z.string().min(1),
  sourceProductId: z.string().min(1),
  sourceReviewId: z.string().min(1),
  rating: z.number().min(0).max(5),
  title: z.string().nullable(),
  body: z.string().min(1),
  author: z.string().min(1),
  reviewDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reviewUrl: z.string().url().nullable(),
  rawPayload: z.record(z.string(), z.unknown()),
});

export type NormalizedReview = z.infer<typeof normalizedReviewSchema>;

export type FetchReviewsResult = {
  productName?: string;
  reviews: NormalizedReview[];
  warnings: string[];
};
