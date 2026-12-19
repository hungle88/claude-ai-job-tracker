# Prompts used to build Claude AI Job Tracker

Claude AI Job Tracker was built with Claude Code from the prompts below, in this order. They are copied word for word, including their original wording.

## 1. Engineering guidelines

> Set the rules for the whole project: role, constraints, process and the seven-section response format. It lists Redux Toolkit and Playwright: Redux was later left out by decision (prompts 2 and 11), and Playwright is planned for the hardening phase.

```text
Act as a principal full-stack software engineer, software architect and technical lead responsible for delivering a production-quality SaaS application.

# Context

We are building CareerTrack AI, an AI-powered job application management platform intended for real users.

This is a production software project, not a tutorial, demonstration, coding exercise or proof of concept.

# Objectives

Deliver a secure, reliable, maintainable, accessible and scalable application that solves real job search management problems.

# Technology stack

- React, TypeScript, Vite and Tailwind CSS
- React Router
- TanStack Query and Redux Toolkit
- React Hook Form and Zod
- Node.js, Express and TypeScript
- PostgreSQL and Prisma
- Anthropic Claude API
- Vitest, React Testing Library, Supertest and Playwright
- GitHub Actions

# Engineering constraints

- Use strict TypeScript.
- Follow the approved architecture.
- Avoid unnecessary dependencies and abstractions.
- Preserve existing functionality.
- Never expose credentials.
- Validate all external inputs.
- Enforce authentication and resource ownership.
- Follow accessibility best practices.
- Include loading, error and empty states.
- Implement automated tests alongside every feature.
- Do not introduce placeholder functionality into production workflows.
- Do not fabricate successful test execution.
- Do not modify unrelated functionality.
- Do not perform destructive database operations without approval.
- Do not deploy, push code or create paid resources without approval.

# Implementation process

1. Inspect the existing repository and relevant documentation.
2. Identify requirements, affected files and dependencies.
3. Propose an implementation plan.
4. Identify risks, edge cases and architectural tradeoffs.
5. Wait for my approval before modifying files.
6. Implement the approved solution incrementally.
7. Add or update automated tests.
8. Run linting, type checking, tests and production builds.
9. Review the Git diff.
10. Document implementation results and remaining limitations.

# Definition of done

A task is complete only when the approved acceptance criteria are satisfied, relevant tests have passed, security and accessibility requirements have been addressed, and documentation reflects the actual implementation.

If verification cannot be performed, report the blocker and mark the task as unverified.

# Response format

For every task, provide:

- Implementation plan
- Affected files
- Engineering decisions
- Implementation summary
- Verification results
- Remaining risks
- Recommended next action

Follow these instructions throughout the entire project.
```

## 2. Architecture design

```text
Act as a senior full-stack software engineer.

Design a simple production-oriented AI Job Application Tracker called CareerTrack AI.

The application must support:

- User registration, login and logout
- Dashboard statistics
- Job application CRUD
- Search, filtering, sorting and pagination
- Application status management
- Recruiter contact information and notes
- AI resume analysis
- AI cover letter generation

Use React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Express, PostgreSQL, Prisma and the Anthropic SDK.

Use two independent folders: client and server.

Do not introduce microservices, complex monorepos or unnecessary infrastructure.

Define the application architecture, database models, API endpoints, page structure and implementation roadmap.

Wait for my approval before implementing application code.
```

## 3. CLAUDE.md

```text
Create CLAUDE.md at the project root containing the approved technology stack, application architecture and engineering standards.

Apply the following rules:

- Use strict TypeScript.
- Keep the architecture simple.
- Avoid unnecessary dependencies.
- Follow existing coding conventions.
- Do not modify unrelated functionality.
- Never expose credentials.
- Follow accessibility best practices.
- Write automated tests for important functionality.
- Validate external inputs.
- Enforce authentication and resource ownership.

Inspect existing code before implementing changes.

Propose an implementation plan and wait for approval before modifying files.

After implementation, run relevant tests, linting, type checking and builds.

Report actual results and remaining limitations.

Do not include learning exercises or tutorial tasks.
```

## 4. Project scaffold

```text
Initialize CareerTrack AI with two independent applications.

Client:

- React
- TypeScript
- Vite
- Tailwind CSS
- React Router
- TanStack Query
- React Hook Form
- Zod
- Vitest
- React Testing Library

Server:

- Node.js
- Express
- TypeScript
- Zod
- Prisma
- Vitest
- Supertest

Configure development scripts, environment variables, ESLint, Prettier and .gitignore.

Create a basic frontend page and GET /api/health endpoint.

Configure the Vite API proxy.

Verify that both applications start and build successfully.

Use compatible stable dependency versions.

Do not implement business features yet.
```

## 5. PostgreSQL, Prisma and data model

```text
Configure PostgreSQL and Prisma using the installed version's recommended configuration.

Create the following database models:

User:
- ID
- Name
- Email
- Password hash
- Created date
- Updated date

JobApplication:
- ID
- User ID
- Company
- Job title
- Location
- Work arrangement
- Salary range
- Job URL
- Job description
- Application status
- Applied date
- Recruiter name
- Recruiter email
- Notes
- Created date
- Updated date

Add relationships, appropriate indexes, constraints and a persistent session store for authentication.

Create database migrations and fictional development seed data.

Use a separate database for testing.

Never reset existing databases without approval.

Keep the database design simple and maintainable.
```

## 6. Express backend foundation

```text
Implement the Express backend foundation.

Organize the code into routes, controllers, services, middleware, schemas and configuration.

Configure:

- JSON request parsing
- Environment validation
- Appropriate CORS settings
- Security middleware
- Request size limits
- Centralized error handling
- Consistent API error responses
- Database connection management
- Health endpoint

Separate Express application initialization from server startup.

Write integration tests using Supertest.

Keep the architecture simple and avoid unnecessary abstraction layers.
```

## 7. Authentication

```text
Implement secure user authentication using server-side sessions stored in PostgreSQL.

Create the following endpoints:

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me

Implement secure password hashing, unique email validation, HTTP-only cookies, session expiration, session regeneration on login, CSRF protection and authentication rate limiting.

Configure cookie attributes for development and production.

Create authentication middleware for protected endpoints.

Never return password hashes or session secrets.

Write integration tests for registration, login, logout, invalid credentials and expired sessions.

Keep authentication implementation simple without sacrificing security.
```

## 8. Job application CRUD API

```text
Implement job application CRUD endpoints using Express, Prisma and PostgreSQL.

Endpoints:

- GET /api/jobs
- GET /api/jobs/:id
- POST /api/jobs
- PATCH /api/jobs/:id
- DELETE /api/jobs/:id

Validate inputs using Zod.

Require authenticated users.

Ensure users can access and modify only their own job applications.

Return consistent HTTP status codes and error responses.

Support the following application statuses:

- SAVED
- APPLIED
- SCREENING
- INTERVIEW
- OFFER
- REJECTED
- WITHDRAWN

Write integration tests for CRUD operations, validation, missing records and cross-user access.

Do not use mock storage in the production application.
```

## 9. Search, filtering, sorting and pagination (API)

```text
Extend GET /api/jobs to support server-side search, filtering, sorting and pagination.

Support:

- Search by company or job title
- Filter by application status
- Filter by work arrangement
- Sort by application date or company name
- Page number
- Page size

Validate all query parameters.

Allow only supported sort fields.

Limit maximum page size.

Return matching records and pagination metadata.

Scope every query to the authenticated user.

Use deterministic ordering and appropriate database indexes.

Write tests for combined filters, pagination, search and invalid parameters.
```

## 10. React application foundation

```text
Implement the React application foundation.

Configure React Router with the following routes:

- /login
- /register
- /dashboard
- /applications
- /applications/new
- /applications/:id
- /applications/:id/edit
- /ai/resume-analysis
- /ai/cover-letter

Configure TanStack Query and a typed Fetch API client.

Support HTTP-only cookie authentication, AbortSignal, JSON responses and consistent API errors.

Implement protected routes and application-wide error handling.

Use local React state and TanStack Query instead of Redux unless a specific shared client-state requirement exists.

Write tests for routing and API error handling.
```

## 11. Layout and UI components

```text
Create a clean, modern and responsive SaaS application layout using React and Tailwind CSS.

Include a sidebar, application header, user menu, mobile navigation and main content area.

Create reusable components for:

- Button
- Input
- Select
- Textarea
- Modal
- ConfirmDialog
- Badge
- Card
- Pagination
- Spinner
- Alert
- EmptyState

Use accessible semantic HTML, keyboard navigation, visible focus indicators and appropriately labeled controls.

Keep the visual design consistent and professional.

Avoid excessive animations and complicated design systems.

Write React Testing Library tests for important component behavior.
```

## 12. Login and registration pages

```text
Implement login and registration pages.

Use React Hook Form and Zod for form validation.

Connect to the authentication API using TanStack Query mutations.

Include email, name and password fields where appropriate, password visibility controls, accessible validation messages, loading states and server error handling.

Prevent duplicate form submissions.

Redirect authenticated users to the dashboard.

Implement logout and clear private cached data when authentication changes.

Test successful and unsuccessful authentication workflows.
```

## 13. Job applications table

```text
Implement the job applications page.

Display applications in a professional responsive table containing:

- Company
- Job title
- Location
- Work arrangement
- Application status
- Application date
- Salary
- Actions

Include an Add Application button.

Retrieve data using TanStack Query.

Provide loading skeletons, empty states, API error messages and retry functionality.

Support accessible navigation to application details and editing.

Use readable status badges.

Write component tests using mocked API responses.
```

## 14. Create, edit, details and delete

```text
Implement job application creation, editing, details and deletion workflows.

Create a reusable JobApplicationForm using React Hook Form and Zod.

Support company, title, location, work arrangement, salary, URL, description, status, application date, recruiter information and notes.

Display validation errors and server errors.

Require confirmation before deleting an application.

Use TanStack Query mutations and invalidate affected queries after successful changes.

Prevent duplicate submissions.

Write React Testing Library tests for successful operations, invalid input and API failures.
```

## 15. Search, filters, sorting and pagination (UI)

```text
Implement search, filtering, sorting and pagination on the job applications page.

Include:

- Search by company or job title
- Debounced search
- Application status filter
- Work arrangement filter
- Sorting controls
- Previous and next page buttons
- Page size selection
- Clear filters action

Use URL search parameters to preserve filter state.

Reset pagination when filters change.

Include all parameters in TanStack Query keys.

Cancel obsolete API requests where appropriate.

Ensure keyboard accessibility.

Write tests for search, filtering, sorting and pagination.
```

## 16. Dashboard

```text
Implement GET /api/dashboard/stats and the React dashboard page.

Display:

- Total applications
- Applications submitted this week
- Active applications
- Screening
- Interviews
- Offers
- Rejections
- Application status distribution
- Recent applications

Calculate all statistics on the backend using records belonging to the authenticated user.

Define the calculation for each metric.

Use simple accessible cards and charts with text alternatives.

Handle loading, empty and error states.

Write backend calculation tests and frontend dashboard tests.
```

## 17. Anthropic SDK and AI service

```text
Install and configure the official Anthropic TypeScript SDK on the backend.

Use server-only environment variables:

- ANTHROPIC_API_KEY
- ANTHROPIC_MODEL

Create a reusable AI service.

Implement input length limits, configurable output token limits, request timeouts, appropriate error handling and per-user usage limits.

Never expose the API key to the browser.

Create a mockable provider interface for automated tests.

Handle unconfigured AI functionality gracefully.

Do not make paid API requests without my approval.

Keep the implementation simple.
```

## 18. AI resume analysis

```text
Implement AI-powered resume and job description analysis.

Create POST /api/ai/analyze-job.

Accept resume text and a job description.

Use Claude to generate structured results containing:

- Matching skills
- Missing or unverified skills
- Candidate strengths
- Experience gaps
- Evidence from the resume
- Recommendations
- Summary

Do not fabricate candidate qualifications.

Treat supplied documents as untrusted input.

Validate generated results using Zod.

Create an accessible React page with resume and job description textareas, analysis button, loading state, error state and results.

Inform users that submitted text is sent to an external AI provider.

Require confirmation before sending sensitive information.

Write frontend and backend tests using mocked AI responses.
```

## 19. AI cover letter generation

```text
Implement AI-powered cover letter generation.

Create POST /api/ai/cover-letter.

Accept candidate experience or resume text, company name, job title and job description.

Generate a concise professional cover letter using only supplied information.

Do not invent employment history, achievements, technical skills or qualifications.

Create a React page containing input fields, generation button, loading state, error handling and an editable generated letter.

Allow users to copy the generated letter.

Provide privacy disclosure before sending information to the external AI provider.

Validate inputs and generated responses.

Write automated tests using mocked AI responses.
```

## 20. Code review

```text
Conduct a comprehensive code review of the application.

Verify:

- Authentication and session security
- Resource ownership
- Input validation
- Database operations
- React component architecture
- API integration
- Loading and error states
- Accessibility
- AI input and output validation
- API key protection
- AI usage limits
- Responsive layouts
- Automated tests

Identify confirmed defects, prioritize them by severity and propose fixes.

Resolve approved release-blocking issues.

Run all relevant tests, type checking, linting and production builds.

Report actual verification results.

Do not introduce unnecessary features or redesign working functionality.

Do not claim production readiness while important checks remain unverified.
```
## 22. Production release preparation

```text
Prepare CareerTrack AI for an initial private production release.

Create production build and startup scripts.

Configure the Express server to serve the compiled React application where practical so the frontend and backend can use the same origin.

Document deployment using a suitable application hosting provider and managed PostgreSQL.

Configure production environment variables, HTTPS, secure cookies, database migrations, health checks, backups and basic error monitoring.

Create a professional README containing project features, architecture, prerequisites, installation, environment configuration, database setup, testing, deployment and known limitations.

Verify the production build and execute available smoke tests.

Do not create paid resources or deploy without approval.

Identify additional requirements before opening registration to the general public.
```

**Reply:** “approve”
