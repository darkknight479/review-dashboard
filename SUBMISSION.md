# AI tools used

- Build using Codex and LLM Model used is GPT 5.5.
- I gave it a cut down version of the TASK.md file and ask it to build it step by step and making regular
commits in the repository.
- I also asked it do npm run build and npm run lint after every commmit to check if everything was working fine and asked it to fix accordingly.

# Tools & tech stack

- Next.js App Router
- PostgreSQL
- Tailwind CSS
- shadcn/ui-style components

# Assumptions

- Amazon pages can be fetched directly and parsed from HTML.
- A small internal tool is acceptable without authentication.
- This is scalable for small internal dashboard but not for production level.
- Manual sync is acceptable instead of scheduled background jobs.

# What You Built

- Built a Next.js App dashboard for AliveCor reviews.
- Built 2 REST APISs: GET/api/reviews and POST /api/sync
- Added filters for rating,source, and search.
- Added PostgreSQL tables for products,reviews and sync history.
- Would have added debouncing to the search input to reduce the number of API calls
- Trade-off Used HTML scraping from Amazon because it fits the assignment,but it can break if Amazon changes its page structure.

# Representative Prompts

- Build this step by step
- Implement Filtering by rating or source or search
- Explain Backend Logic to me

# Catching AI Mistakes

- Amazon parser used the wrong review selectors.Fixed by inspecting Amazon HTML and adding the correct selectors
- Database scripts did not load .env.Caught when npm run db:init still showed DATABASE_URL is required.
- Sync button originally used force: true.Caught when repeated sync calls would refetch unncessarily.

