# CareerTrack AI

Track job applications, manage recruiter contacts and notes, and use Claude to analyse resumes
and draft cover letters.

The repository has two independent projects:

| Folder    | Stack                                                                      |
| --------- | -------------------------------------------------------------------------- |
| `client/` | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query        |
| `server/` | Express 5, TypeScript, PostgreSQL, Prisma 7 (and the Anthropic SDK, later) |

## Prerequisites

- Node.js 24 (`nvm use` reads `.nvmrc`)
- PostgreSQL 17, either your own install or `docker compose up -d` (uses `docker-compose.yml`)

## Server

```bash
cd server
cp .env.example .env        # adjust DATABASE_URL if you are not using docker-compose
npm install                 # also generates the Prisma client
npm run db:migrate          # applies migrations to your local database
npm run dev                 # http://localhost:4000
```

Health checks: `GET /api/v1/health` (process up) and `GET /api/v1/health/ready` (database reachable).

## Client

```bash
cd client
npm install
npm run dev                 # http://localhost:5173, proxies /api to the server
```

## Quality checks (run in each folder)

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

CI (`.github/workflows/ci.yml`) runs the same checks for both projects and applies the Prisma
migrations to a fresh PostgreSQL service container.
