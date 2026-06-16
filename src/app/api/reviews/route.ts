import { NextResponse } from "next/server";
import { getLatestReviews } from "@/lib/reviews/repository";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedLimit = Number(searchParams.get("limit") ?? 20);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 50)
      : 20;
    const minRatingParam = searchParams.get("minRating");
    const requestedMinRating =
      minRatingParam === null ? Number.NaN : Number(minRatingParam);
    const minRating = Number.isFinite(requestedMinRating)
      ? Math.min(Math.max(requestedMinRating, 1), 5)
      : undefined;
    const source = searchParams.get("source")?.trim() || undefined;
    const search = searchParams.get("search")?.trim().slice(0, 80) || undefined;

    const reviews = await getLatestReviews({
      limit,
      minRating,
      source,
      search,
    });

    return NextResponse.json({
      data: reviews,
      meta: {
        count: reviews.length,
        limit,
        filters: {
          minRating,
          source,
          search,
        },
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Unable to load reviews",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
