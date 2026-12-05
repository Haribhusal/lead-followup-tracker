# QuireLead Management System

A Next.js + TypeScript lead management app with:
- NextAuth authentication (credentials + optional Google OAuth)
- MongoDB + Mongoose models
- Lead, source, follow-up, note, and import APIs
- Dashboard, leads table/detail, source management, import flow, settings
- Tiptap notes editor and Embla KPI carousel

## Stack
- Next.js App Router
- TypeScript
- Tailwind CSS
- NextAuth.js
- MongoDB (Mongoose)
- Tiptap
- Embla Carousel

## Setup
1. Install dependencies:
```bash
npm install
```
2. Copy env file and fill values:
```bash
cp .env.example .env.local
```
3. Start dev server:
```bash
npm run dev
```

App runs on `http://localhost:3000`.

## Required Environment Variables
- `MONGODB_URI`
- `MONGODB_DB`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `GOOGLE_CLIENT_ID` (optional)
- `GOOGLE_CLIENT_SECRET` (optional)

## Daily AI lead search
- On Vercel, Vercel Cron calls `GET /api/cron/ai-outreach` once a day (`vercel.json`, `0 8 * * *`, which is 08:00 UTC).
  Set `CRON_SECRET` in the Vercel project's environment variables; the route refuses to run without it.
- On a long-running `next start` server, `instrumentation.ts` schedules the same job with node-cron
  (`AI_OUTREACH_CRON`, default `0 8 * * *` in server time).
- A project that already ran in the last 20 hours is skipped, so a repeated trigger never sends a second batch of emails.

## Key Routes
- `/login`, `/register`
- `/dashboard`
- `/leads`, `/leads/:id`
- `/sources`
- `/import`
- `/settings`

## API Endpoints
- `GET/POST /api/leads`
- `GET/PUT/DELETE /api/leads/:id`
- `GET/POST /api/sources`
- `GET/DELETE /api/sources/:id`
- `POST /api/imports/csv`
- `POST /api/imports/excel`
- `POST /api/imports/json`
- `POST /api/imports/url`
- `GET/POST /api/followups`
- `PUT/DELETE /api/followups/:id`
- `GET/POST /api/notes`
- `POST /api/register`

## Verification
- `npm run lint` passes
- `npm run build` passes
