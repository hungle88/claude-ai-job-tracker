# Claude AI Job Tracker

Production SaaS for tracking job applications: auth, dashboard statistics, application CRUD with
search/filter/sort/pagination, status management, recruiter contacts and notes, AI resume analysis
and AI cover letter generation. Real users, real data. No demos, placeholders, learning exercises or
tutorial tasks.

**Roadmap:** 1 scaffold + CI (done) → 2 auth → 3 applications CRUD and list → 4 status, contacts,
notes → 5 dashboard → 6 resumes and AI → 7 hardening and Playwright. Stop for review after each
phase. Sections below describe the approved target design; check the code for what exists today.

## Stack (approved)

Exact versions are pinned in each `package.json`; that file is the source of truth.

- **Runtime:** Node 24 (`.nvmrc`). Run `nvm use` first; the machine default Node 21 is too old.
- **Language:** TypeScript 6.0, strict. Stay below 6.1 until typescript-eslint supports it.
- **Client:** React 19, Vite 8, Tailwind CSS 4, React Router 8, TanStack Query 5, React Hook Form,
  Zod 4.
- **Server:** Express 5, Zod 4, pino, helmet, Prisma 7 stable with `@prisma/adapter-pg`,
  PostgreSQL 17. Do not move to Prisma 8 (npm `latest` is a release candidate).
- **AI:** `@anthropic-ai/sdk`, model `claude-opus-5-5`.
- **Testing:** Vitest 5, React Testing Library, Supertest, Playwright. CI: GitHub Actions.
- **Not used, by decision:** Redux, monorepo/workspace tooling, microservices, shared packages,
  extra infrastructure beyond one Postgres.

## Architecture

- `client/` and `server/` are independent projects: own `package.json`, lockfile, tsconfig, lint
  and tests. Nothing is shared; each keeps its own Zod schemas, and Supertest contract tests guard
  against drift.
- **Server:** `routes → controllers → services → Prisma`. One folder per feature in
  `server/src/modules/<feature>/`: `<feature>.routes.ts` (wiring only), `<feature>.controller.ts`
  (HTTP only: parse input with `schema.parse(req.body | req.query | req.params)`, call the service,
  send the response), `<feature>.service.ts` (business logic and Prisma; no `req`/`res`), and
  `<feature>.schemas.ts` (Zod) only when the feature takes input. No generic validation middleware
  or base classes: a thrown `ZodError` becomes a 400 in the central handler. Cross-cutting code
  lives in `src/middleware/`, `src/lib/`, `src/config/env.ts`. `createApp()` in `src/app.ts` builds
  the app for Supertest; `src/server.ts` only listens, checks the database once, and shuts down.
- **Middleware order** (`src/app.ts`): request id → helmet → CORS (only `CORS_ORIGINS`; empty means
  same-origin only) → `Cache-Control: no-store` on `/api` → CSRF protection (state-changing
  requests: a foreign `Origin` gets 403, a non-JSON body gets 415) → JSON parser (strict, 200 kB) →
  routes → 404 → `errorHandler`.
- **Client:** one folder per feature in `client/src/features/<feature>/` (components, hooks,
  schemas, types). Server state lives in TanStack Query, list filters in URL search params,
  everything else in local React state.
  - API calls go through `apiRequest(path, { schema, method, body, signal })` in
    `src/api/http.ts`: it sends the cookie, validates the response with the Zod `schema` (no
    schema → `undefined`, for 204s), times out after 30 s, and throws `ApiError` (`status` 0 for
    network/`TIMEOUT`; `INVALID_RESPONSE` for a bad body). Caller aborts are rethrown unchanged.
    Show errors with `errorMessage(error)` or `<ErrorAlert>`, never raw text; map a 400/409 to
    form fields with `applyServerFieldErrors`.
  - Session: `useSession()` (query key `["auth","session"]`; `null` = signed out). Signed-in
    routes sit under `RequireAuth` → `AppLayout`; `/login` and `/register` under `GuestOnly`,
    which follows `redirectTo` only through `safeRedirectPath`. A 401 from any non-auth query or
    mutation signs the user out and clears their cached data (`lib/queryClient.ts`).
    `clearPrivateData` (`features/auth/cache.ts`) runs whenever the user may change: login and
    registration clear first; logout does a full page load. Other tabs hear of a login or logout
    through `BroadcastChannel` (`authChannel.ts`), reset their data and re-check the session. Auth
    mutations use `gcTime: 0` and are `reset()` when settled, so no password stays in the cache;
    forms also guard against double submits with a ref, and a wrong password is cleared and
    refocused. Password fields use `PasswordInput` (Show/Hide, announced). Queries retry only
    network/5xx errors; mutations never retry.
  - Each page sets its title with `usePageTitle`. Page errors render inside `AppLayout`
    (`RouteErrorPage`), keeping the navigation. Pages for unbuilt phases use
    `UnavailableFeature`, a heading and one honest line, no fake data or dead controls.
  - UI: build from `src/components/ui/` (`Button`, `Input`, `Select`, `Textarea`, `Modal`,
    `ConfirmDialog`, `Badge`, `Card`, `Pagination`, `Spinner`, `Alert`, `EmptyState`) rather
    than styling raw elements. Style a router `Link` as a button with `buttonClasses()`; never
    put a `button` inside a link. Every interactive element uses `FOCUS_RING`. `Button` defaults
    to `type="button"`; `loading` keeps it focusable. Form fields take `label`, `hint`, `error`
    and `ref` (spread `register()`). `Modal` is hand-built (jsdom has no `showModal`): it traps
    focus, makes the page `inert` and restores focus; `ConfirmDialog` focuses Cancel first.
    `Pagination` renders links from `hrefForPage`. Plain Tailwind: slate neutrals, one indigo
    accent, control borders `slate-500` (3:1 contrast), no animation beyond the spinner.
  - Layout: desktop sidebar from 1024 px (`lg`), mobile drawer below; the account menu is a
    disclosure button, not an ARIA `menu`.
  - Lists (`features/applications/`): the URL is the list state. `listParams.ts` parses it
    leniently (invalid values → defaults, so the server never sees them), writes it without
    defaults (`toSearchString`) and builds the API query (`toApiQuery`). Query keys hold every
    parameter (`jobsKeys.list(params)`); the query passes TanStack Query's `signal`, so obsolete
    requests are aborted. Any change but the page returns to page 1; search waits
    `SEARCH_DELAY_MS` and replaces the history entry, other changes push one. Every list handles
    loading (skeleton plus one `role="status"` message), empty, no-matches, past-the-end and
    error-with-retry states, and keeps rows on screen (`keepPreviousData`, `aria-busy`) while
    new ones load. Tables use a `caption`, `th scope`, `aria-sort`, a row header for the record
    name, a focusable scroll region and links named after the record ("Edit Acme, Engineer").
    Calendar dates are formatted in UTC (`formatCalendarDate`) so they never shift a day.
  - Record forms (`JobApplicationForm`): the form schema (`jobForm.ts`) mirrors the server's
    rules and turns input strings into the API payload (`""` → `null`). The form owns the
    double-submit guard, its own pending state (not `isSubmitting`, which an ignored second
    submit clears) and error display; pages pass an `onSubmit` that rejects with the API error.
    Edits send only changed fields (`changedFields`); no changes means no request. Mutations
    (`mutations.ts`) store the saved record under `jobsKeys.detail(id)` and invalidate
    `jobsKeys.lists`; delete removes the record and treats a 404 as already deleted. Deletes go
    through `ConfirmDialog`. One-time confirmations travel in router state (`withNotice`,
    `useNotice`), which is cleared after reading.
  - Tests: `tests/support/fakeApi.ts` (`signedIn` includes an empty jobs page) and
    `tests/support/jobs.ts` (`makeJob`, `makePage`, `listUrl`, `jobUrl`).
- **API:** everything under `/api`, unversioned (one SPA ships with its API): `/api/health`,
  `/api/health/ready`, `/api/auth/*`, `/api/jobs`, `/api/dashboard/stats`. In dev, Vite proxies `/api`
  to `API_PROXY_TARGET` (default `http://localhost:4000`, same origin). Every error is
  `{ error: { code, message, details? } }`, produced by `AppError` and the central `errorHandler`,
  which also maps Prisma errors (P2002/P2003 → 409, P2025 → 404, unreachable database → 503) and
  never returns database or internal messages to clients. Lists return
  `{ data, meta: { page, pageSize, total, totalPages } }`, with `pageSize` capped at 100 and
  `sortBy` limited to an allowlist.
- **Auth** (`server/src/modules/auth/`): `POST /api/auth/register` (201, signs in),
  `POST /api/auth/login`, `POST /api/auth/logout` (204, idempotent), `GET /api/auth/me`.
  - Sessions live in the `Session` table. The cookie holds 32 random bytes (base64url); only their
    SHA-256 hash is stored. Expiry slides to 7 days after last use, capped at 30 days after
    creation; `lastUsedAt`/`expiresAt` are written at most hourly. Expired sessions are deleted on
    sight. Login and register always issue a new session, and login deletes the one the request
    arrived with.
  - Cookie: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` = time to expiry. Production:
    `__Host-ct_session` + `Secure`. Development and test: `ct_session`, not Secure (plain HTTP).
  - Passwords: argon2id (m=19456 KiB, t=2, p=1), 12–128 characters. Login failures are one generic
    401 for unknown email and wrong password, with a dummy hash check so timing matches.
  - Rate limits (in memory, per IP): 10 _failed_ logins per 15 minutes, 5 registrations per hour.
  - Protect routes with `requireAuth`; read the user with `authUser(res)`. Return users only through
    `publicUserSelect`; never select `passwordHash` or `tokenHash` into a response.
  - CSRF: SameSite=Lax plus the Origin and JSON-only checks above. No CSRF tokens.
- **Jobs** (`server/src/modules/jobs/`, all behind `requireAuth`): `GET /api/jobs` →
  `{ data, meta }`, `GET /api/jobs/:id` → `{ job }`, `POST /api/jobs` → 201 `{ job }` +
  `Location`, `PATCH /api/jobs/:id` → `{ job }`, `DELETE /api/jobs/:id` → 204.
  - List parameters (strict: unknown or repeated single-value params → 400): `q` (≤100 chars,
    case-insensitive contains on company OR jobTitle; `%`, `_`, `\` escaped by `escapeLike`
    because Prisma does not escape them), `status` and `workArrangement` (comma-separated or
    repeated), `sortBy` (`updatedAt` default, `appliedDate`, `company`), `sortOrder` (default
    `asc` for company, `desc` otherwise), `page` (1–10,000), `pageSize` (1–100, default 20).
    Order is always sort field then `id` in the same direction; undated jobs sort last.
  - Ownership: every query and write filters on `{ id, userId }`. Another user's job, a missing
    job and a malformed id all return the same 404. `userId` is never accepted or returned.
  - Input: strict Zod objects (unknown keys → 400). `null` or `""` clears an optional field.
    `appliedDate` is `YYYY-MM-DD` in and out. Salary rules (min ≤ max, currency required with a
    salary) are checked in the service against stored values merged with the PATCH.
- **Dashboard** (`server/src/modules/dashboard/`, behind `requireAuth`): `GET
/api/dashboard/stats?tz=<IANA zone>` (default UTC; unknown zone → 400) →
  `{ stats: { total, appliedThisWeek, active, byStatus, week }, recent }`. Definitions: total =
  every application; appliedThisWeek = `appliedDate` from Monday of the current ISO week through
  today, both in `tz`, any status; active = APPLIED, SCREENING, INTERVIEW or OFFER; byStatus =
  current count per status, every status present (a snapshot: there is no status history);
  recent = the 5 newest by `createdAt`, then `id`. Total and active are derived from the same
  `groupBy` as byStatus so they always agree. The service takes `now` so tests can fix the date.
  The client sends the browser's zone, and job mutations invalidate `dashboardKeys.all`.
- **Data model:** `server/prisma/schema.prisma` is the source of truth. Four models: User,
  Session (the persistent session store), AiRequest (one row per AI request: feature, status,
  model, token usage; counted by the daily limit), JobApplication (recruiter name/email and notes are
  columns; `ApplicationStatus`: SAVED, APPLIED, SCREENING, INTERVIEW, OFFER, REJECTED,
  WITHDRAWN, default SAVED; `WorkArrangement`: ONSITE, HYBRID, REMOTE). Users own applications,
  sessions and AI requests, deleted with the user. CHECK constraints (lowercase email, non-blank
  names, salary range, currency format, token-hash format, non-negative token counts, AI
  `completedAt` set exactly when not PENDING) live in migration SQL because Prisma can't express
  them; keep them when editing. Later phases add their own tables (resumes and AI results in phase 6). Change the schema only through a new migration (`npm run db:migrate`); never edit an applied
  migration.
- **Databases:** `careertrack` (development) and `careertrack_test` (tests only, via `.env.test`).
  Never reset, drop or truncate a non-test database without explicit approval. Test helpers refuse
  any database whose name doesn't end with `_test`.

## Commands

Run in `client/` or `server/`:

```bash
npm install            # server: also runs `prisma generate`
npm run dev
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

Server only: `npm run test:db` (database tests against `careertrack_test`), `npm run db:migrate`
(dev), `npm run db:deploy` (CI and prod), `npm run db:status`, `npm run db:seed` (fictional
`demo@example.com` data; needs `SEED_DEMO_PASSWORD`), `npm run db:generate`. Local Postgres:
`docker compose up -d` at the repo root (creates both databases), or your own install.

## Engineering standards

- **Strict TypeScript.** No `any`, `@ts-ignore` or `@ts-expect-error`, and no unchecked `as` casts
  of external data. A non-null `!` needs a comment saying why it is safe. Lint uses
  typescript-eslint `strictTypeChecked`; keep it passing, and don't disable rules inline without a
  reason in the comment.
- **Keep the architecture simple.** Use the layers above and add no new ones. Add an abstraction
  only when a second real use exists.
- **Avoid unnecessary dependencies.** Prefer the platform and existing dependencies. Justify any
  new dependency in the plan, pin it with `--save-exact`, and keep `npm audit` at 0
  vulnerabilities.
- **Follow existing conventions.** Match the naming, file layout, error handling and test style of
  nearby code. Format with Prettier (`printWidth` 100).
- **Do not modify unrelated functionality.** Keep diffs scoped to the task, and raise unrelated
  problems you find instead of fixing them silently.
- **Never expose credentials.** No secrets in code, tests, fixtures, logs, commits or the client
  bundle. Config goes in `.env` (gitignored) and is listed in `.env.example` without real values.
  The Anthropic key is used only by the server. The logger redacts cookies, authorization headers
  and password fields; extend the redaction list when adding new sensitive fields.
- **Validate external inputs.** Every request body, query and param is validated with Zod at the
  route boundary, and env vars by `src/config/env.ts` at boot. AI output is validated against a Zod
  schema before it is stored or returned. Client forms use React Hook Form with a Zod resolver. Cap
  string lengths and payload sizes.
- **Enforce authentication and resource ownership.** Every route except `/api/auth/register`,
  `/api/auth/login`, `/api/auth/logout` and `/api/health` requires `requireAuth` and a
  valid session. Every query on user data is scoped by `userId` in the service layer, never trusting
  an ID from the client alone. A resource owned by another user returns **404**, not 403.
- **Accessibility.** Use semantic HTML (real `button`, `a`, headings in order, landmarks). Every
  form control has a visible label, and validation errors are linked with `aria-describedby`.
  Everything works by keyboard, with a visible focus style. Async status and errors are announced
  (`role="status"`/`aria-live`, `role="alert"`). Meet WCAG 2.2 AA contrast, and never use color as
  the only signal. Modals trap focus and return it when closed.
- **Tests for important functionality.**
  - Server: Supertest for every endpoint, covering the success path, validation errors, 401
    without a session, and 404 for another user's resource. Database behaviour (constraints,
    cascades, ownership queries) is tested in `tests/db/` against the test database.
  - Client: React Testing Library for forms, error states and key flows. Query by role or label.
  - E2E: Playwright for the main user journeys.
  - CI mocks the Anthropic SDK; never call the paid API in tests.
  - No skipped, placeholder or snapshot-only tests.
- **No placeholder functionality** in production flows: no TODO stubs, fake data or dead buttons.

## AI features

- Server-only, in `server/src/modules/ai/`. Settings in `.env`: `ANTHROPIC_API_KEY` (empty = AI
  off: `/api/ai/status` reports `available: false` and AI requests get 503 `AI_UNAVAILABLE`),
  `ANTHROPIC_MODEL` (default `claude-opus-5-5`), `AI_MAX_OUTPUT_TOKENS` (thinking included),
  `AI_TIMEOUT_MS` (whole call, retry included; at most 120 s because the browser waits 135 s,
  `AI_REQUEST_TIMEOUT_MS`), `AI_DAILY_REQUEST_LIMIT` (20), `AI_MAX_INPUT_CHARS`. Effort (`medium`), retries
  (1) and the server-side refusal fallback (`fallbacks: "default"`, beta
  `server-side-fallback-2026-07-01`) are constants in `anthropic.provider.ts`.
- Features call `AiService.run({ userId, feature, system, inputs, maxOutputTokens?, signal? })`
  for text, or `runStructured(request, zodSchema)` for JSON, never the SDK. Structured requests
  send the schema as `output_config.format` (`betaZodOutputFormat`, which turns limits such as
  `max` into descriptions), and the service validates the reply with the same schema: invalid →
  502 `AI_INVALID_OUTPUT` (FAILED, counted, logged with issue paths only). Controllers pass a
  signal that aborts when the client disconnects (`AI_CANCELLED`, 499). It checks availability and input size (400 naming the sizes; never truncates), allows one
  request at a time per user (429 `AI_BUSY`), reserves the daily limit (insert a PENDING
  `AiRequest`, then count; 429 `AI_QUOTA_EXCEEDED` with `resetsAt`), calls the provider, and
  records outcome and tokens. The limit counts, in a rolling 24 hours, requests that reached the model
  (SUCCEEDED, REFUSED, or with tokens) and PENDING ones younger than `STALE_PENDING_MS` (10
  minutes; older ones were interrupted by a restart and never finished). Outcomes: refusal → 422 `AI_REFUSED`; cut off → 502
  `AI_INCOMPLETE`; timeout → 504 `AI_TIMEOUT`; busy or down → 503 `AI_UNAVAILABLE`; our key,
  billing, model or request → 502 `AI_ERROR` (logged as an error). Provider text never reaches
  clients; logs carry only status, error type and Anthropic request id.
- `AiProvider` (`ai.provider.ts`) is the seam: tests pass a fake provider to `createAiService`, or
  a fake `MessagesApi` to `createAnthropicProvider`, and `createApp({ aiService })`. Test configs
  force an empty key; never call the paid API in tests or without approval.
- The SDK client is created only with an explicit key, so it never falls back to
  `ANTHROPIC_AUTH_TOKEN` or a developer's `ant auth login` profile.
- Resume and job-description text is untrusted data. It goes only in the user message, each part in
  its own tag (`AiInput.tag`) via `delimitInputs`, which escapes anything in the text that looks
  like one of the request's tags so it can't close its block early. `UNTRUSTED_INPUT_RULE` is
  appended to every system prompt.
- **Job analysis** (`POST /api/ai/analyze-job`, `jobAnalysis.*`): `{ resumeText, jobDescription }`
  (each 50–50,000 characters) → `{ analysis }` with summary, matchingSkills and strengths (each
  with a word-for-word `evidence` quote), missingSkills (`missing` | `unverified`),
  experienceGaps and recommendations. Nothing is stored but the `AiRequest` row. `verifyEvidence`
  checks every quote against the resume (case, whitespace, quote marks and `…` ignored): an
  unproven match becomes unverified, an unproven strength is dropped. Never trust the model's
  claims about the candidate.
- **Cover letter** (`POST /api/ai/cover-letter`, `coverLetter.*`): `{ resumeText, companyName,
jobTitle, jobDescription }` (names 1–200 characters; each field is its own tagged input) →
  `{ coverLetter: { letter, unverifiedClaims } }`. Claude returns the letter (300–4,000
  characters, plain text, no placeholders) plus every claim about the candidate with a quote;
  claims whose quote isn't in the resume (`isQuotedFrom`, `evidence.ts`) are listed for the user
  to check. The letter itself is never rewritten.
- Client (`features/ai/`): each page reads `GET /api/ai/status` (off → an honest notice, no
  form; `AiUsageLine` shows the shared limit) and shows `AiPrivacyNotice` before anything is
  sent. Forms submit through `useAiSubmit`: double-submit guard, pending and error state, and
  (via `findSensitive`: emails, phone numbers, ID-like numbers, dates of birth) a
  `ConfirmDialog` before sending personal information. AI mutations use `gcTime: 0`, are aborted
  when their page unmounts (`useAbortOnUnmount`), and are `reset()` when settled, so no resume text stays in the cache; results live in page state only.
  The cover letter is an editable `Textarea` with a Copy button (`navigator.clipboard`, with a
  failure message), and generating again asks first if the letter was edited. `errorMessage` shows the server's message for
  `AI_*` codes, which are written for users.

## Workflow

1. Inspect the existing code and docs before changing anything.
2. Propose a plan covering requirements, affected files, dependencies, risks, edge cases and
   tradeoffs. **Wait for approval before modifying files.**
3. Implement in small increments, with tests.
4. Run `format:check`, lint, typecheck, tests and build in every affected project, then review
   `git diff`.
5. Report actual results. Never claim a check passed without running it; if one could not run, say
   so and name the blocker.

Every response uses these sections: Implementation plan, Affected files, Engineering decisions,
Implementation summary, Verification results, Remaining risks, Recommended next action.

Never run destructive database operations, push, deploy, or make paid API calls without explicit
approval.

## Gotchas

- In Vitest, a hook such as `beforeEach(() => mock.mockReset())` returns the mock, and Vitest runs a
  returned function as a teardown. Use a block body: `beforeEach(() => { mock.mockReset(); })`.
- Prisma 7 does not load `.env` itself; `prisma.config.ts` calls `process.loadEnvFile()`.
- The Prisma client is generated into `server/src/generated/` (gitignored, ESM, `.js` import
  extensions) and imported from `../generated/prisma/client.js`.
- Express 5 forwards rejected async handlers to the error handler, so no async wrapper is needed.
- With the pg driver adapter, `prisma.$connect()` succeeds even when the database is down (it
  connects lazily), and an unreachable database surfaces as `PrismaClientKnownRequestError` with a
  socket code such as `ECONNREFUSED`, not `P1001`. Use `checkDatabase()` to test reachability.
- `npm run db:migrate` can't create its shadow database (the `careertrack` role lacks CREATEDB).
  Write the SQL with `npx prisma migrate diff --from-config-datasource --to-schema
prisma/schema.prisma --script` against an up-to-date dev database, add CHECKs by hand, save it
  as `prisma/migrations/<timestamp>_<name>/migration.sql`, then `npm run db:deploy`.
- Give Prisma filter objects built outside the call an explicit type (`Prisma.XWhereInput`).
  Inferring them made type-aware lint take minutes per file.
- `error instanceof Anthropic.APIError` narrows to `APIError<any, ...>`, which lint flags as
  unsafe; narrow with a type guard (`error is Anthropic.APIError`) instead.
