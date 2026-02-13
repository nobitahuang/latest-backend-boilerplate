# Universal Backend

A production-ready, reusable API backend boilerplate built with modern TypeScript.

## Stack

- **Runtime:** Node.js 20
- **Framework:** [Hono](https://hono.dev) — lightweight, fast, edge-ready
- **ORM:** [Drizzle ORM](https://orm.drizzle.team) + PostgreSQL
- **Auth:** Supabase Auth / Firebase Auth (swappable via `AUTH_PROVIDER` env var)
- **Storage:** S3-compatible (AWS S3, Cloudflare R2, MinIO, etc.)
- **Validation:** Zod
- **Deployment:** Docker + Docker Compose, Dokploy-ready

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your actual values
```

### 3. Start Postgres (via Docker)

```bash
docker compose up postgres -d
```

### 4. Run database migrations

```bash
npm run db:push
```

### 5. Start dev server

```bash
npm run dev
```

Server starts at `http://localhost:3000`.

## Docker Deployment

```bash
docker compose up --build -d
```

## Dokploy Deployment

1. Push this repo to your Git provider.
2. In Dokploy, create a new **Docker Compose** application.
3. Point it to this repo.
4. Set all environment variables from `.env.example` in the Dokploy UI.
5. Deploy.

### Required Environment Variables

| Variable                    | Description                                        |
| --------------------------- | -------------------------------------------------- |
| `DATABASE_URL`              | PostgreSQL connection string                       |
| `SUPABASE_URL`              | Supabase project URL                               |
| `SUPABASE_ANON_KEY`         | Supabase anonymous key                             |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key                          |
| `FIREBASE_PROJECT_ID`       | Firebase project ID                                |
| `FIREBASE_CLIENT_EMAIL`     | Firebase service account email                     |
| `FIREBASE_PRIVATE_KEY`      | Firebase private key (with `\n` for newlines)      |
| `S3_ENDPOINT`               | S3-compatible endpoint URL                         |
| `S3_ACCESS_KEY_ID`          | S3 access key                                      |
| `S3_SECRET_ACCESS_KEY`      | S3 secret key                                      |
| `S3_BUCKET`                 | S3 bucket name                                     |
| `S3_PUBLIC_URL`             | (Optional) Public CDN URL for uploaded files       |
| `AUTH_PROVIDER`             | `"supabase"` or `"firebase"` (default: `supabase`) |

## API Endpoints

| Method | Path             | Description                                          |
| ------ | ---------------- | ---------------------------------------------------- |
| `GET`  | `/health`        | Health check                                         |
| `POST` | `/auth/signup`   | Register a new user                                  |
| `POST` | `/auth/login`    | Authenticate a user                                  |
| `POST` | `/uploads/image` | Upload an image (multipart/form-data, field: `file`) |

## Scripts

| Script                | Description                      |
| --------------------- | -------------------------------- |
| `npm run dev`         | Start dev server with hot reload |
| `npm run build`       | Compile TypeScript to `dist/`    |
| `npm start`           | Run compiled production build    |
| `npm run db:generate` | Generate Drizzle migrations      |
| `npm run db:migrate`  | Run Drizzle migrations           |
| `npm run db:push`     | Push schema directly to DB       |
| `npm run db:studio`   | Open Drizzle Studio              |

## Project Structure

```
src/
├── config/          # Env validation, DB, Supabase, Firebase, S3 clients
├── db/
│   └── schema/      # Drizzle table definitions
├── middleware/       # Logger, error handler
├── routes/          # Hono route handlers
├── services/
│   ├── auth/        # Auth provider abstraction (Supabase / Firebase)
│   └── storage.ts   # S3 upload logic
├── types/           # Shared TypeScript interfaces
├── app.ts           # Hono app composition
└── index.ts         # Server bootstrap
```
