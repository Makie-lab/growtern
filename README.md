# GrowTern

Career growth platform for students, graduates, employees, freelancers and job seekers in the Philippines: a **200-item AHP-weighted competency assessment**, career path identification, gap-matched learning resources and consultations with verified Philippines-based experts.

This branch (`SIA-Branch`) implements the **To-Be architecture** from the Group 11 Architectural Design Document (Deliverables 1–6): Phase 1 (Minimum Viable Integration) and the core of Phase 2. It is built to be **hosted locally**.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS · React Flow · PostgreSQL (PGlite locally, PostgreSQL 17 in Docker) · Nodemailer

## Run it locally

Requires Node.js 20.9 or newer.

### Option A: one command, nothing else to install (recommended)

```bash
git clone https://github.com/Makie-lab/growtern.git
cd growtern
git checkout SIA-Branch
npm install
npm run dev
```

Open http://localhost:3000.

- The database is **PGlite**: real PostgreSQL compiled to WebAssembly and stored in `.data/pglite`. Migrations and reference data run automatically on first start.
- The **notification worker** runs inside the web server, because PGlite allows one process per data folder.
- Emails go to the **local mailbox** at http://localhost:3000/dev/mailbox (linked in the sidebar).
- The terminal prints the local staff accounts. They all use the password `growtern-local-dev`:

| Account | Role |
| --- | --- |
| `admin@growtern.local` | Administrator: roles, expert verification, resources, notification review queue |
| `reviewer@growtern.local` | Model reviewer: publishes question sets and AHP models |
| `maria.santos@example.com`, `ramon.garcia@example.com`, … (the 8 sample experts) | Expert: expert desk |

To reset, stop the server and delete `.data/`.

### Option B: Docker Compose (PostgreSQL 17, separate worker, Mailpit)

```bash
cp .env.example .env        # set the passwords
docker compose up --build
```

- App: http://localhost:3000. Mailpit inbox: http://localhost:8025.
- `migrate` runs migrations and seeds as the schema owner, then exits.
- `app` connects as `growtern_app`. `worker` connects as `growtern_worker`, which cannot read answers, results, password hashes or consultation messages (`db/migrations/002_roles.sql`).
- Optional daily `pg_dump` backups: `docker compose --profile backup up -d backup` writes to `./backups`.

### Option C: your own PostgreSQL

Set `DATABASE_URL` in `.env`, run `npm run dev`, and run `npm run worker` in a second terminal.

### Production mode without Docker

```bash
npm run build
SEED_ADMIN_PASSWORD='choose-a-password' npm start
```

In production mode, staff accounts are created only when `SEED_ADMIN_PASSWORD` is set. The local mailbox is visible to administrators only.

## Try the main flow

1. **Sign up** at `/sign-up`. You must accept the privacy notice. Open the local mailbox, click the verification link and confirm.
2. **Assessment**: choose 1–4 pathways. Answers autosave to your account. Open the same test on another browser and it resumes.
3. **Submit**: the result page shows the AHP breakdown, the content and model versions used, learning resources for your lowest competencies, and verified experts.
4. Sign in as **admin** and verify an expert in the admin console. Then, as the learner, send that expert a request and tick "Share this result".
5. Sign in as that **expert**: the expert desk shows the request and the shared report. Accept it, then complete it. The learner gets an email at each step.
6. As the learner, **revoke** the share on the dashboard. The expert's report link now returns 403.

## How this maps to the architecture document

| ADD requirement | Implementation |
| --- | --- |
| Central PostgreSQL replacing the JSON file (ADR-02, §5) | `db/migrations/001_init.sql`, `src/server/db/` |
| Verified identity, no email-only linking (ADR-07, §7.7) | Password (scrypt) + email verification; random session tokens stored as SHA-256 hashes; sign-out revokes the session (`src/server/identity.ts`) |
| Roles: learner, expert, model reviewer, administrator (§4.4) | `accounts.role`, checked on every route (`requireRole`) |
| Account-owned drafts with revisions; cross-device resume (§4.6) | `PUT /api/v1/attempts/{id}` with `expectedRevision`; 409 on conflicts |
| Submission contract with Idempotency-Key (§6.6.1, §8.3, ADR-06) | `POST /api/v1/attempts/{id}/submit` (`src/server/assessments.ts`, `docs/api/openapi-tobe.yaml`) |
| Result + event in one transaction (transactional outbox, ADR-04) | `outbox_events` written in the submit transaction (`src/server/events.ts`) |
| Worker with leases, back-off 30/60/120 s, review after 5 failures (ADR-05, §8.4) | `src/server/notifications/worker.ts`, `docs/api/asyncapi.yaml` |
| Versioned, immutable question sets and AHP models; CR < 0.10 and reviewer approval to publish (ADR-09) | `assessment_versions`, `scoring_models`, database triggers, admin console |
| Authorized reports, explicit revocable sharing, audit of every access (ADR-08) | `/reports/[id]`, `result_shares`, `access_audit` (`src/server/guidance.ts`) |
| Verified experts; consultation lifecycle with recorded transitions (§4.6) | `experts`, `expert_requests`, `expert_request_transitions`, `/expert` |
| Gap → reviewed, competency-tagged resources (§4.3, §5.7) | `learning_resources`, `resource_competencies`, result page |
| Privacy notice and consent (RA 10173, §5.4) | `/privacy`, consent checkbox at sign-up |
| De-identified admin reporting, cohorts under 10 suppressed (§5.4) | Admin console summary |
| JSON → PostgreSQL migration: keep IDs, hold bad records, re-score, no resend (§10.5) | `npm run db:import-json` (`src/server/migration.ts`) |
| Same-origin writes, size limits, rate limiting (§7.7 Writes and abuse) | `src/server/http.ts` (403 / 413 / 429) |
| Swappable adapters for email (ADR-11) | `local` and `smtp` providers (`src/server/notifications/provider.ts`) |
| IaC, CI, health checks (§7.3–7.5) | `Dockerfile`, `compose.yaml`, `.github/workflows/ci.yml`, `/api/health`, `eslint.config.mjs` |

## Checks

```bash
npm run typecheck
npm run lint
npm test          # TC1–TC18 from ADD §9.4, plus lifecycle, immutability and database-role tests
npm run build
```

The tests run against an in-memory PostgreSQL (PGlite), so they need no setup.

## Moving prototype data

If you used the JSON prototype (commit `b3bae03`), its data is in `.data/growtern.json`. Stop the dev server, then run:

```bash
npm run db:import-json            # or: npm run db:import-json path/to/growtern.json
```

- Profiles, attempts and requests keep their IDs, and each is recorded in `legacy_key_map`.
- Every attempt is re-scored with model version 1 and must match its stored score.
- Records that fail validation go to **Admin → Migration exceptions**.
- The old outbox is never re-sent.
- Migrated users claim their history by signing up with the same email and following the emailed link.
- The import is safe to re-run.

## How the AHP scoring works

1. **Competency score**: difficulty-weighted percentage correct per competency (`src/lib/scoring.ts`).
2. **Competency weights**: each pathway has a Saaty 1–9 pairwise comparison matrix. Its principal eigenvector gives the weights, and CR = CI / RI must be below 0.10 (`src/lib/ahp.ts`).
3. **Pathway AHP score** = Σ weightᵢ × competency scoreᵢ.
4. **Career fit**: each of the 12 careers has its own matrix over the same competencies.
5. **Identified career path**: the best-fitting career across the pathways taken.

The weights are stored as **versioned scoring models**. To change them, an admin or reviewer proposes a draft in the admin console, and a different reviewer publishes it. Old results keep the version they were scored with. All 16 current matrices have CR ≤ 0.0173.

## Configuration

See `.env.example`. Main variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | unset (PGlite) | PostgreSQL connection string |
| `WORKER_MODE` | `in-process` with PGlite, `separate` with PostgreSQL | Where the notification worker runs |
| `EMAIL_PROVIDER` | `local` | `local` (in-app mailbox) or `smtp` (`SMTP_URL`) |
| `EMAIL_LOCAL_FAIL_RATE` | `0` | Simulate provider outages (0–1) to watch retries and the review queue |
| `APP_URL` | `http://localhost:3000` | Links in emails; cookies are `Secure` when this is `https://` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | local defaults outside production | Starter staff accounts |

## Not included

These are planned for later phases or need decisions that are still open:

- **External vendors.** The identity and email vendors are still to be selected, so local adapters stand in for them.
- **Hosting.** There is no hosted deployment, HTTPS reverse proxy, or encrypted off-host backups yet.
- **Content editing.** There is no in-app question editor. Changing questions in code creates a draft question-set version, which a reviewer publishes.
- **Phase 3–4 work.** Item analysis, group AHP, analytics and scaling are not built.
- **Sample experts.** The 8 experts are samples with `example.com` addresses. Replace them with real, consenting experts before any pilot.

## Directory structure

```
growtern/
├── compose.yaml, Dockerfile, .env.example
├── db/
│   ├── migrations/                  # 001_init.sql (schema), 002_roles.sql (least-privilege grants)
│   └── docker/init-roles.sh         # Creates app and worker login roles in Docker
├── docs/api/                        # openapi-tobe.yaml, asyncapi.yaml
├── scripts/                         # worker.ts, migrate.ts, import-json.ts
├── tests/                           # TC1–TC18 and role tests (node:test + PGlite)
└── src/
    ├── instrumentation.ts           # Prepares the database; starts the in-process worker with PGlite
    ├── proxy.ts                     # Redirects signed-out users away from account pages
    ├── server/                      # Server-only modules
    │   ├── db/                      # Client (PGlite or pg), migrations, singleton
    │   ├── identity.ts              # Accounts, passwords, sessions, verification, role guards
    │   ├── assessments.ts           # Drafts, submission, results
    │   ├── content.ts               # Versioned question sets and AHP models
    │   ├── guidance.ts              # Experts, consultations, sharing, report authorization, resources
    │   ├── events.ts, audit.ts      # Outbox envelope, access audit
    │   ├── notifications/           # Providers, templates, consumer + worker, runtime
    │   ├── admin.ts, migration.ts, seed.ts, http.ts
    ├── app/
    │   ├── (app)/                   # Home, assessment, career path, experts, dashboard,
    │   │                            # expert desk, admin console, privacy, dev mailbox
    │   ├── api/                     # auth/*, profile, health, v1/attempts, v1/consultations,
    │   │                            # v1/shares, v1/admin/*
    │   ├── reports/[id]/            # Authorized printable report
    │   ├── sign-in/, sign-up/, verify-email/
    │   └── (platform)/              # Original free-resources landing pages
    ├── lib/                         # ahp.ts, scoring.ts, careerProfile.ts, report.ts, account.ts
    ├── data/                        # Question bank, pathways, experts, resources, competency tags
    └── components/                  # App shell, assessment, experts, admin, account
```
