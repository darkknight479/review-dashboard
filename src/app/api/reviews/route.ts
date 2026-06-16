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

    const reviews = await getLatestReviews(limit);

    return NextResponse.json({
      data: reviews,
      meta: {
        count: reviews.length,
        limit,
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
