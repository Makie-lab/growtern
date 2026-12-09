# GrowTern: research-alignment branch

This branch aligns GrowTern with the study *Web-Based Career Pathway Recommendation for BSIT Graduating Students and Fresh Graduates of PUP Quezon City Using AHP-Weighted Competency Matching* (Chapters 1 to 3; Appendices D, E and F).

- Respondents answer **Questionnaire A** (Appendix D): consent, Parts I to IV, their results, then Part V.
- The system ranks four pathways (Software Development, Technical Support, Systems Analysis, Data) with AHP weights built from entry-level job postings, shows the requirement fit and the largest competency gaps, and links two to three free resources to each gap.
- Accounts are private: only the owner can open their answers and results.
- Locally the data are stored in **Microsoft SQL Server**. When hosted: the website on **Vercel** and the data in **Neon PostgreSQL** (`docs/DEPLOY_VERCEL_NEON.md`) or **Azure SQL Database** (`docs/DEPLOY_VERCEL_AZURE.md`).

The `main` branch keeps the original website (the 200-item knowledge test, the 12-career ranking and the experts page). The free-resources website (`/explore`, `/category/*`) is the same on both branches.

**Status:** ready for the pilot test on a local machine, with a *provisional* weight model (equal weights, required level 3). The main data collection needs the coded job postings, the final model and the checked learning resources (see [Before the main data collection](#before-the-main-data-collection)).

## Run it on your computer

You need Node.js 22 or newer and Docker Desktop (for SQL Server 2025 Express), or SQL Server 2022 or 2025 Express installed directly.

**Windows:** extract the zip file to `C:\`, double-click `1-Setup.cmd` once, then `2-Start-GrowTern.cmd` each time. `3-Start-Placeholder.cmd` opens the placeholder data. The steps are in **[docs/WINDOWS_SETUP.md](docs/WINDOWS_SETUP.md)**.

**Mac or Linux** ([docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md)):

```bash
npm ci
npm run setup:local      # .env, SQL Server in Docker Desktop, the database, the build (asks for the sa password; Enter creates one)
npm run start:local      # http://localhost:3000 (this computer only); add -- --placeholder for the placeholder data
```

The separate steps still work: `npm run setup:env`, `npm run db:setup`, `npm run build`, `npm start`.

`npm run study:check` lists anything that blocks the current study phase.

## What respondents see

| Page | What it does |
| --- | --- |
| `/` | Home: what the questionnaire is, the four pathways, your current status |
| `/sign-up`, `/sign-in` | Account with full name, e-mail and password (at least 8 characters) |
| `/assessment` | Questionnaire A overview and your progress |
| `/assessment/take` | Consent and Parts I to IV. Every step is saved under your account, so you can stop and continue later |
| `/assessment/result` | Readiness ranking, match score S<sub>p</sub>, requirement fit RF<sub>p</sub>, the three largest gaps per pathway with free resources |
| `/assessment/usability` | Part V (SUS and item 11), open only after the results were shown |
| `/reports/result` | Printable report of your own results (no name or e-mail on it) |
| `/career-path` | Readiness ranking and the stored AHP model of each pathway |
| `/dashboard` | Progress, name, password, sign-out, download your data, withdraw, delete your account |
| `/explore` | Free resources website (unchanged) |

## Study settings (`.env`)

Restart the app after changing them.

| Setting | Values | Meaning |
| --- | --- | --- |
| `STUDY_MODE` | `on` (default), `off` | `on` hides the Experts page, its links and consultation requests until the respondent has submitted Questionnaire A (then they appear, also on the results page). `off` shows them to everyone. |
| `STUDY_PHASE` | `pilot` (default), `main` | `pilot` shows the pilot consent and tags records "pilot". `main` needs the final model. |
| `WITHDRAWAL_OPEN` | `yes` (default), `no` | Set `no` when data analysis starts; respondents can then no longer delete their answers themselves. |
| `COOKIE_SECURE` | `auto` (default), `yes`, `no` | `auto` marks the session cookie Secure when the site is served over HTTPS. |
| `DB_PROVIDER` | `mssql` (default), `postgres` | SQL Server locally and on Azure SQL Database; PostgreSQL on Neon (or Supabase). |

## Researcher commands

| Command | Use |
| --- | --- |
| `npm run setup:local` | The whole local setup, step by step (`1-Setup.cmd` on Windows). Safe to run again; it keeps the settings and the data. |
| `npm run start:local [-- --placeholder]` | Start SQL Server and the website and open the browser (`2-Start-GrowTern.cmd`, `3-Start-Placeholder.cmd` on Windows). |
| `npm run setup:env` | Create `.env` with a new `DATA_ENCRYPTION_KEY` and app password. Never overwrites a value. |
| `npm run db:setup` | Create or update the database (safe to run again). |
| `npm run study:check` | Pre-flight check before the pilot or the main collection. |
| `npm run postings:screen -- --candidates <file or folder> [--worksheets]` | Screen the candidate job postings against the inclusion rules (Section 3.5, Table 3.5) before coding; writes `screening.csv` and, with `--worksheets`, empty coding sheets to `private/screening/`. |
| `npm run model:build -- --postings <folder> --levels <file> [--kappa <file>]` | Build the posting-based model (`src/data/study/model.json`). Templates: `docs/templates/`. Then `npm run build` and restart. |
| `npm run study:export [-- --pilot-only \| --include-pilot \| --include-incomplete]` | Pseudonymized CSV for analysis in `exports/`; `key.csv` (UUID to name and e-mail) is written apart. |
| `npm run study:cards -- --seed <n>` | Select the 30 profiles for Questionnaire C as Appendix F §1 states (15 per group; all of a group with 10 to 14; waits while a group has fewer than 10) and write their cards and the selection log. |
| `npm run study:purge -- --pilot [--with-accounts]` | Delete the pilot data before the main collection. |
| `npm run study:purge -- --all` | End of the study: delete every response and account. |
| `npm run placeholder:create` / `placeholder:start` / `placeholder:remove` | Made-up data that run the whole study before the real data exist, in a separate database (see [Placeholder data](#placeholder-data)). |
| `npm run account:reset-password -- <e-mail>` | Temporary password for a respondent who forgot theirs (confirm their identity first). |

The full researcher workflow is in [docs/RESEARCHER_GUIDE.md](docs/RESEARCHER_GUIDE.md).

## Placeholder data

Until the real postings, respondents and expert ratings exist, `npm run placeholder:create` fills a separate database (`growtern_placeholder`) with made-up data and runs the real researcher tools on them:

- 54 made-up respondents, scored with a model built from made-up postings
- the 30 profile cards
- six made-up field experts with their readiness ratings in the Questionnaire B layout

`npm run placeholder:start` shows these data in the system at http://localhost:3001, with a "Placeholder data" banner on every page. The study's own database, model and app are not touched. None of it is study data. See [docs/placeholder/README.md](docs/placeholder/README.md) for the details and how the real data replace it.

## Privacy and security design

- **Accounts:** passwords hashed with scrypt; 5 wrong passwords lock the account for 15 minutes; a wrong e-mail and a wrong password give the same message.
- **Sessions:** a random 256-bit token in an `HttpOnly`, `SameSite=Lax` cookie (Secure over HTTPS), valid for 7 days; the database keeps only its SHA-256 hash. Sign-out ends it on the server.
- **Owner-only access:** no page or API takes a result ID. Every request reads the signed-in account and loads only that account's response.
- **Storage:** account details (`accounts`) are kept apart from the answers (`responses`, keyed by a random UUID); `respondent_links` is the only link. Answers and results are encrypted in the app with AES-256-GCM, bound to the UUID. The key is in `.env`, never in the database. The app's SQL Server login can read and write the study tables and cannot change them.
- **Requests:** an Origin check on every request that changes data, JSON only, rate limits, security headers (CSP, frame blocking). Fonts are self-hosted; no third-party scripts.
- **Study mode** opens the practitioner directory only after Questionnaire A is submitted, so it cannot shape the scored answers. The practitioners listed must never be Questionnaire B field experts. The e-mail sender is a placeholder and sends nothing.

## Tests

```bash
npm test             # scoring engine (41 checks against an independent Python reference), AHP, encryption, workflow on embedded PostgreSQL
npm run test:mssql   # the same workflow and privacy tests on the SQL Server in .env (temporary database)
npm run test:http    # with the app running: owner-only access, CSRF, cookies and encryption at rest over HTTP
npm run typecheck && npm run lint && npm run build
```

## Before the main data collection

1. Code the job postings (no employer names in this public repository), assign L<sub>fw</sub>, run the inter-coder check, and run `npm run model:build`.
2. Check every learning resource and fill in `checkedOn` in `src/data/study/resources.ts`.
3. `npm run study:purge -- --pilot`, set `STUDY_PHASE=main`, rebuild, restart, and run `npm run study:check` until nothing blocks.

## Hosting

The website on Vercel (region Singapore, `vercel.json`) with one of two databases:

- **Neon PostgreSQL** (`docs/DEPLOY_VERCEL_NEON.md`): `npm run deploy:env -- --neon`, then `ENV_FILE=.env.neon npm run db:setup`, which creates the tables as the owner and a role `growtern_app` that can only read and write them.
- **Azure SQL Database** (`docs/DEPLOY_VERCEL_AZURE.md`): `npm run deploy:env -- --server <name>`, then `ENV_FILE=.env.azure npm run db:setup`.

Before real respondents use it, the research team must approve hosting and Appendix D must name the providers (PAPER_REVISION_NOTES R13). E-mail is still a placeholder, so there is no password reset by e-mail. Supabase also works: `DB_PROVIDER=postgres npm run db:setup -- --supabase`.

## Directory structure

```
1-Setup.cmd, 2-Start-GrowTern.cmd,   Windows: double-click to set up and start (docs/WINDOWS_SETUP.md)
3-Start-Placeholder.cmd
compose.yaml                         SQL Server 2025 Express in Docker Desktop
database/mssql/001_schema.sql        SQL Server tables (local)
database/postgres/                   PostgreSQL / Supabase tables and row-level security
docs/                                setup guide, researcher guide, research-alignment reports, CSV templates
scripts/                             researcher commands (npm run …)
src/proxy.ts                         sends signed-out visitors to sign-in
src/app/(app)/                       home, Questionnaire A, results, Part V, career path, account
src/app/(platform)/                  free-resources website (explore, categories)
src/app/api/                         auth, account, questionnaire (owner-only)
src/app/reports/result/              printable report of the owner's results
src/data/study/                      Appendix D text, pathways, courses, model, resources
src/lib/study/                       scoring engine, AHP, validation, workflow
src/lib/auth/, src/lib/security/     accounts, sessions, encryption, password hashing
src/lib/db/                          SQL Server and PostgreSQL drivers, every SQL statement
tests/                               unit, workflow and HTTP tests
```

The 8 expert profiles in `src/data/experts.ts` are samples. They are grouped by the four study pathways and, while `STUDY_MODE=on`, appear only after Questionnaire A is submitted. Replace them with real practitioners before the study.
