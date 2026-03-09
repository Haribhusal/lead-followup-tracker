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
