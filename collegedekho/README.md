# CollegeSaarthi - College & University Discovery Platform

A CollegeDekho-style college directory with a built-in AI data pipeline.

## Features

### Public site
- **Home** - hero search with autocomplete, stream tiles, featured colleges, NIRF ranking strip, popular states
- **Listings** (`/colleges`) - search + filters (stream, institute type, category, state, fee range, rating, exam, NIRF-only, hostel-only), 6 sort options, pagination, mobile filter drawer, shareable URLs
- **College detail** (`/colleges/[slug]`) - overview, courses & fees (UG/PG tabs), cutoff tables, facilities, verified badge, similar colleges, enquiry form
- **Shortlist** (`/shortlist`) - bookmark colleges (localStorage)
- **Enquiry** - admission lead capture (name/phone/course) stored as leads

### Admin & data pipeline (`/admin`)
- Review queue sorted by profile completeness
- **AI Extract**: paste any college website URL -> the server fetches the page, an LLM extracts courses, fees, seats, exams and facilities -> every field gets a confidence score -> you review and apply
- Confidence policy: >=90% auto-publish, 60-89% review, <60% verify manually
- Every applied course stores its `sourceUrl` as evidence
- Lead inbox with counts

### CSV importer (for the real 45,000-college dataset)
```bash
npm run import-colleges path/to/file.csv           # insert new, skip existing
npm run import-colleges path/to/file.csv --upsert  # merge new fields into existing rows
```
Maps AISHE / UGC / AICTE exports and team spreadsheets. Column names are
case-insensitive aliases (see `scripts/import-colleges.ts` HEADERS map).
Dedupes by `aisheCode` (master key) or name+state fallback.

## Stack
- Next.js 16 (App Router) + React 19 + Tailwind CSS 4
- SQLite via Prisma (College, Course, Cutoff, Facility, Enquiry models)
- z-ai-web-dev-sdk (LLM) for the extraction pipeline

## Data notes
Seeded with 37 well-known Indian institutions for demo purposes - figures are
approximate. Production data: import AISHE directory first, enrich via
AI extraction + team verification. Never scrape competitor sites.

## Scripts
```bash
npm run dev               # start dev server
npm run seed              # re-seed demo data
npm run import-colleges   # load CSV data
```
