import { NextResponse } from "next/server";
import { syncReviews } from "@/lib/reviews/sync";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const summary = await syncReviews({ force: Boolean(body.force) });
    const status = summary.status === "failed" ? 502 : 200;

    return NextResponse.json({ data: summary }, { status });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Unable to sync reviews",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
