# FitCheck 2.0

Fashion size & fit advisor — **Express + PostgreSQL** backend and **React (Vite)** frontend.

No third-party fashion APIs. Size recommendations use your own brand size charts and a category-weighted scoring engine (`PERFECT` / `GOOD` / `TIGHT` / `LOOSE`).

## Stack

| Layer | Tech |
|--------|------|
| Frontend | React, Vite, React Router, Tailwind CSS 4 |
| Backend | Node.js, Express |
| Database | **PostgreSQL** + Prisma 7 |
| Auth | JWT + bcrypt |

## Setup

### 1. PostgreSQL

```bash
brew services start postgresql@16
createdb fitcheck2   # if needed
```

### 2. Server

```bash
cd server
cp .env.example .env   # or use existing .env
npm install
npm run setup          # prisma generate + migrate deploy (does NOT delete data)
npm run dev            # http://localhost:5001 (5000 is often AirPlay on macOS)
```

**First-time empty database only:** `npm run setup:dev` loads small demo catalog (wipes if any data exists).

**Never run `npm run seed:fresh`** unless you intentionally want to **delete everything** and replace with demo data.

**Production database:** run `npm run db:migrate` only. Do not run `seed` or `seed:fresh`.

**New schema changes (dev):** `npm run db:migrate:dev -- --name your_change_name`

### 3. Client

```bash
cd client
npm install
npm run dev            # http://localhost:5173
```

Set `VITE_API_URL=http://localhost:5001/api` in `client/.env`.

## Demo accounts (local seed only)

- User: `demo@gmail.com` / `demo123` (body profile pre-seeded)
- Admin: `admin@fitcheck.com` / `admin123`

Only created when you run `npm run seed` in development.

## RAG (semantic search + fit assistant)

No database migrations. On startup the API builds a **TF-IDF index in memory** from your existing product rows (or loads `server/data/rag-index.json` if you build one).

Optional: set `GEMINI_API_KEY` (preferred) or `OPENAI_API_KEY` on the server for embeddings and natural-language fit answers. The Render build runs `npm run rag:build` to create the vector index.

```bash
cd server
npm run rag:build
```

## Key API

- `POST /api/auth/register|login`
- `GET /api/auth/me`
- `GET|PUT /api/profile`
- `GET /api/products`, `GET /api/products/:slug`
- `GET /api/fit-score?productId=` — ranked sizes + dimension breakdown
- `GET /api/rag/search?q=` — semantic product search (no DB schema change; in-memory / file index)
- `POST /api/rag/ask` — fit Q&A grounded in product + your fit profile
- `POST /api/orders`, `GET /api/orders/mine`
- `GET /api/admin/*` — products, charts, users, orders

## Project layout

```
fitcheck-2.0/
├── server/   # Express API + Prisma schema + seed
└── client/   # React storefront + FitReport UI
```
