# AliveCor Review Dash

A small internal review dashboard for recent AliveCor/KardiaMobile store reviews.

The app keeps fetching/storage separate from display:

- `npm run reviews:sync` fetches recent reviews and stores them in PostgreSQL.
- `GET /api/reviews?limit=20` returns the latest stored reviews from the database.
- The dashboard reads from that REST API and never scrapes upstream pages on page load.

## Stack

- Next.js App Router
- PostgreSQL
- REST API routes
- Tailwind CSS
- shadcn/ui-style components

## Step-by-step setup

1. Install dependencies:

```bash
npm install
```

2. Start PostgreSQL:

```bash
docker compose up -d
```

3. Create `.env` from the sample:

```bash
copy .env.example .env
```

4. Create the database tables:

```bash
npm run db:init
```

5. Fetch and store reviews:

```bash
npm run reviews:sync
```

Use `npm run reviews:sync -- --force` to bypass the freshness window.

6. Start the dashboard:

```bash
npm run dev
```

Open `http://localhost:3000`.

## API

### `GET /api/reviews`

Returns the latest stored reviews, newest first.

Query params:

- `limit`: optional, defaults to `20`, max `50`.

### `POST /api/sync`

Runs the same ingestion flow as `npm run reviews:sync`.

Optional JSON body:

```json
{
  "force": true
}
```

## Deduplication and failure handling

- Reviews are deduped with a unique `(source, source_review_id)` database constraint.
- Products are deduped with a unique `(source, source_product_id)` database constraint.
- Recently synced products are skipped for `SYNC_FRESHNESS_MINUTES` unless `--force` is used.
- Fetches use a timeout via `FETCH_TIMEOUT_MS`.
- Malformed reviews are skipped with warnings instead of stopping the whole run.
- Store failures are recorded in `sync_runs`; one failed product does not block the others.

## Commit plan used

1. `Scaffold Next.js app`
2. `Add review ingestion pipeline`
3. `Expose review REST API`
4. `Build reviews dashboard UI`
5. `Document setup and operations`
