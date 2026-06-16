"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  CalendarDays,
  ExternalLink,
  RefreshCw,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type Review = {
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

type ApiResponse = {
  data?: Review[];
  error?: string;
  detail?: string;
};

function formatSource(source: string) {
  return source.replace("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function ratingTone(rating: number) {
  if (rating >= 4) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (rating >= 3) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-rose-200 bg-rose-50 text-rose-700";
}

export function ReviewsDashboard() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastLoadedAt, setLastLoadedAt] = useState<Date | null>(null);

  const averageRating = useMemo(() => {
    if (!reviews.length) {
      return null;
    }

    const total = reviews.reduce((sum, review) => sum + Number(review.rating), 0);
    return (total / reviews.length).toFixed(1);
  }, [reviews]);

  async function loadReviews() {
    setError(null);

    try {
      const response = await fetch("/api/reviews?limit=20", {
        cache: "no-store",
      });
      const payload = (await response.json()) as ApiResponse;

      if (!response.ok) {
        throw new Error(payload.detail ?? payload.error ?? "Unable to load reviews");
      }

      setReviews(payload.data ?? []);
      setLastLoadedAt(new Date());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load reviews");
    } finally {
      setIsLoading(false);
    }
  }

  async function syncReviews() {
    setIsSyncing(true);
    setError(null);

    try {
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ force: true }),
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.detail ?? payload.error ?? "Sync failed");
      }

      await loadReviews();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sync failed");
    } finally {
      setIsSyncing(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(loadReviews);
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-cyan-700">
              <Activity className="size-4" />
              AliveCor Review Dash
            </div>
            <h1 className="text-3xl font-semibold tracking-normal text-slate-950 sm:text-4xl">
              Latest customer reviews
            </h1>
            <p className="max-w-3xl text-sm leading-6 text-slate-600">
              Recent KardiaMobile store reviews, sorted newest first from the
              internal review database.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={loadReviews} disabled={isLoading}>
              <RefreshCw className={isLoading ? "animate-spin" : ""} />
              Refresh
            </Button>
            <Button onClick={syncReviews} disabled={isSyncing}>
              <RefreshCw className={isSyncing ? "animate-spin" : ""} />
              Sync reviews
            </Button>
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Visible reviews</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold">{reviews.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Average rating</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold">{averageRating ?? "-"}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Last loaded</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm font-medium text-slate-700">
                {lastLoadedAt ? lastLoadedAt.toLocaleTimeString("en-IN") : "-"}
              </div>
            </CardContent>
          </Card>
        </section>

        {error ? (
          <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <section className="space-y-3">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, index) => (
              <Card key={index}>
                <CardContent className="space-y-4 pt-5">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-16 w-full" />
                </CardContent>
              </Card>
            ))
          ) : reviews.length ? (
            reviews.map((review) => {
              const rating = Number(review.rating);

              return (
                <Card key={review.id}>
                  <CardContent className="flex flex-col gap-4 pt-5">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={ratingTone(rating)}>
                            <Star className="mr-1 size-3 fill-current" />
                            {rating.toFixed(1)}
                          </Badge>
                          <Badge>{formatSource(review.source)}</Badge>
                          <span className="flex items-center gap-1 text-xs text-slate-500">
                            <CalendarDays className="size-3" />
                            {formatDate(review.review_date)}
                          </span>
                        </div>
                        <h2 className="text-lg font-semibold text-slate-950">
                          {review.title || "Untitled review"}
                        </h2>
                        <p className="text-sm text-slate-500">
                          {review.author} · {review.product_name}
                        </p>
                      </div>
                      {review.review_url ? (
                        <Button asChild variant="ghost" size="sm">
                          <a
                            href={review.review_url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Open source review"
                          >
                            <ExternalLink />
                          </a>
                        </Button>
                      ) : null}
                    </div>
                    <p className="text-sm leading-6 text-slate-700">{review.body}</p>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-sm text-slate-600">
                No reviews are stored yet.
              </CardContent>
            </Card>
          )}
        </section>
      </div>
    </main>
  );
}
