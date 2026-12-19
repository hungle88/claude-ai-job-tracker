# Claude AI Job Tracker

Track job applications with recruiter details and notes, and use Claude to analyse resumes
and draft cover letters.

The repository has two independent projects:

| Folder    | Stack                                                                                     |
| --------- | ----------------------------------------------------------------------------------------- |
| `client/` | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod |
| `server/` | Express 5, TypeScript, PostgreSQL, Prisma 7 (and the Anthropic SDK, later)                |

## Screenshots

Captured from a local instance with fictional demo data (`npm run db:seed`) and no AI provider
configured. All screenshots are in [docs/screenshots](docs/screenshots).

| Dashboard                                                       | Applications                                                  |
| --------------------------------------------------------------- | ------------------------------------------------------------- |
| ![Dashboard](docs/screenshots/03-dashboard.png)                 | ![Applications list](docs/screenshots/04-applications.png)    |
| **Search, filters and sorting**                                 | **Application details**                                       |
| ![Filtered list](docs/screenshots/05-applications-filtered.png) | ![Details](docs/screenshots/06-application-details.png)       |
| **Edit form**                                                   | **Mobile**                                                    |
| ![Edit form](docs/screenshots/07-application-edit.png)          | ![Mobile dashboard](docs/screenshots/11-mobile-dashboard.png) |

## Prerequisites

- Node.js 24 (`nvm use` reads `.nvmrc`)
- PostgreSQL 17 with two databases: `careertrack` (development) and `careertrack_test` (tests).
  - Docker: `docker compose up -d` creates both (role `careertrack`, password `careertrack`).
  - Your own install: create a `careertrack` role and both databases, e.g.
    `createuser -P careertrack && createdb -O careertrack careertrack && createdb -O careertrack careertrack_test`.

## Server

```bash
cd server
cp .env.example .env        # adjust DATABASE_URL if needed; set SEED_DEMO_PASSWORD to seed
cp .env.test.example .env.test
npm install                 # also generates the Prisma client
npm run db:migrate          # applies migrations to the development database
npm run db:seed             # optional: fictional demo@example.com account with 12 applications
npm run dev                 # http://localhost:4000
```

Database commands: `db:migrate` (create/apply migrations in development), `db:deploy` (apply only;
CI and production), `db:status`, `db:seed`. None of them reset a database. Never run
`prisma migrate reset` against a database you care about.

Tests: `npm test` needs no database. `npm run test:db` runs against the separate test database from
`.env.test`; it applies migrations, then empties its tables between tests, and refuses to run unless
the database name ends with `_test`.

Health checks (unversioned): `GET /api/health` (process up) and `GET /api/health/ready`
(database reachable). Auth: `POST /api/auth/register`, `POST /api/auth/login`,
`POST /api/auth/logout`, `GET /api/auth/me` (session cookie). Jobs (signed in):
`GET /api/jobs`, `GET /api/jobs/:id`, `POST /api/jobs`, `PATCH /api/jobs/:id`, `DELETE /api/jobs/:id`.
List example: `GET /api/jobs?q=acme&status=APPLIED,INTERVIEW&workArrangement=REMOTE&sortBy=appliedDate&sortOrder=desc&page=1&pageSize=20`.

## Client

```bash
cd client
cp .env.example .env        # optional: API_PROXY_TARGET defaults to http://localhost:4000
npm install
npm run dev                 # http://localhost:5173, proxies /api to the server
```

Open http://localhost:5173 and create an account. Routes: `/login`, `/register`, `/dashboard`,
`/applications`, `/applications/new`, `/applications/:id`, `/applications/:id/edit`,
`/ai/resume-analysis`, `/ai/cover-letter`. Everything except `/login` and `/register` requires
signing in. The dashboard, application and AI pages are placeholders until their phases ship.

## Quality checks (run in each folder)

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

CI (`.github/workflows/ci.yml`) runs the same checks for both projects, applies the Prisma
migrations to a fresh PostgreSQL service container, runs the database tests, and runs the seed
twice.
