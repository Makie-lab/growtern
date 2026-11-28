# Web-Based Career Pathway Recommendation for BSIT Graduating Students and Fresh Graduates of PUP Quezon City Using AHP-Weighted Competency Matching

GrowTern's web app (Next.js 16, Tailwind CSS, React Flow) on a **Microsoft SQL** database (T-SQL). The parts the paper
covers (Questionnaire A, the AHP weights, the scoring engine, results, the researcher's analysis and the data
dictionary) are stored procedures, functions and views. The Next.js server renders the pages, calls the procedures
and reads the views, and its database user can do nothing else. GrowTern's other features (free resources, categories,
role comparison, theme, practitioner directory) are kept as they were and sit outside the study.

**On a MacBook Air M2: double-click `Start-System.command`** (full beginner guide: [docs/MAC_SETUP.md](docs/MAC_SETUP.md)).

## Documents

| Document | Contents |
|---|---|
| [docs/PAPER_REVISIONS.md](docs/PAPER_REVISIONS.md) · `Paper_Revisions.pdf` | **Phase 1:** the changes to make in the research paper (minimal; required, conditional, optional) |
| [docs/LAPSES.md](docs/LAPSES.md) · `Lapses_Report.pdf` | Lapses found in the papers and the system, and their status |
| [docs/LMR.md](docs/LMR.md) · `LMR.pdf` | **Phase 3:** Logical Model Report: ERDs, relational schema, relationship types, normalization, delete rules |
| [docs/DDR.md](docs/DDR.md) · `DDR.pdf` | **Phase 3:** Data Dictionary Report: every table, column, constraint, relationship, view, routine, trigger (generated) |
| [docs/STORED_PROCEDURES.md](docs/STORED_PROCEDURES.md) · `Stored_Procedures.pdf` | Explanation of every stored procedure, function, view group, trigger and security object |
| [docs/TRACEABILITY.md](docs/TRACEABILITY.md) · `Verification_Report.pdf` | **Phase 4:** 1:1 check of the paper against the system, rubric coverage and test results |
| [docs/GFORM_ALIGNMENT.md](docs/GFORM_ALIGNMENT.md) · `GForm_Alignment_Report.pdf` | **Phase 5:** paper ↔ system ↔ Google Form, item by item; corrected form script `tools/gform/FormA_aligned.gs` |
| [docs/ONLINE_SETUP.md](docs/ONLINE_SETUP.md) · `Online_Setup_Guide.pdf` | Free online hosting: Vercel + Azure SQL Database, one script |
| [docs/MAC_SETUP.md](docs/MAC_SETUP.md) · `Mac_Setup_Guide.pdf` | Installing Docker and running the system on a Mac M2, step by step |
| [docs/DATABASE_OPTIONS.md](docs/DATABASE_OPTIONS.md) | Local Microsoft SQL vs Azure SQL Database vs Supabase: pros, cons, recommendation |

## What the system offers

| Page | What it does | Database objects |
|---|---|---|
| `/sign-up`, `/sign-in` | E-mail + password account (bcrypt); session cookie, only its SHA-256 hash is stored | `sp_register_account`, `vw_account_login`, `sp_record_login`, `sp_session_*` |
| `/assessment` | Overview of Questionnaire A and your progress | `vw_my_assessment` |
| `/assessment/take` | Consent, Part I status, Part II checklist, Part III 22 competencies (1-5), Part IV 17 course grades, submit; Part V usability (SUS) after the result | `sp_give_consent`, `sp_save_demographics`, `sp_save_survey`, `sp_save_self_ratings`, `sp_save_grades`, `sp_submit_assessment`, `sp_save_sus` |
| `/assessment/result/[id]` | Pathway ranking, competency scores, gaps, readiness, free resources, practitioners | `vw_assessment_scores`, `vw_readiness_ranking`, `vw_top_gaps`, `vw_gap_resources`, `sp_mark_results_viewed` |
| `/career-path` | The AHP weights of the active model, pairwise matrices, CR | `vw_active_model`, `vw_active_model_weights`, `vw_model_matrix`, `vw_model_consistency` |
| `/dashboard` | Your status, results, consultation requests, withdraw from the study | `vw_my_assessment`, `vw_my_consultation_requests`, `sp_withdraw_respondent` |
| `/reports/[id]` | Printable result (owner only) | same views as the result page |
| `/experts` | Sample practitioner profiles for the four pathways, consultation request (outside the study) | `sp_request_consultation`, `vw_my_consultation_requests` |
| `/admin/…` (researcher) | Postings, weight model, resources, respondents, validation, analysis (Problems 1-4, Ho1-Ho3), profile cards, exports, **Database** (constraints, relationships, ERD, data dictionary, procedures, views, triggers, security) | `sp_add_posting`, `sp_code_posting`, `sp_build_model`, `sp_run_bootstrap`, `sp_select_validation_profiles`, `vw_friedman`, `vw_top1_kappa`, `vw_sus_summary`, `vw_dd_*`, … |
| `/explore`, `/category/[slug]` | GrowTern's free resources (unchanged) | none |

## Folder layout

```
growtern/
├── Start-System.command / Stop-System.command / Reset-Data.command   double-click on a Mac
├── setup-mac.sh                checks Docker, writes .env with random passwords, starts everything
├── setup-online.sh             free online copy: Azure SQL Database + Vercel
├── docker-compose.yml          mssql + installer (one-time) + app on http://localhost:3000
├── compose.sqlserver.yml       SQL Server 2022 (the Mac default, through Rosetta)
├── Dockerfile                  Node.js 22, Next.js standalone server + installer scripts
├── vercel.json                 Vercel: Next.js, Singapore region (next to the Azure database)
├── database/sqlserver/         T-SQL, run in this order by scripts/db-install.mjs
│   ├── 01_schema.sql             42 tables; named PK, FK, UNIQUE, DEFAULT, CHECK constraints
│   ├── 02_seed_reference.sql     pathways, Table 3.1, 22 competencies + levels, Tables 3.3, 3.6, 3.7, RI, Parts II and V
│   ├── 03_functions.sql          18 functions: Saaty rule, required level, scores, SUS, t / F / normal, Shapiro-Wilk
│   ├── 04_views.sql              93 views: postings, model, results, Problems 1-4, Ho1-Ho3, profile cards, app views
│   ├── 05_procedures.sql         34 stored procedures (every write goes through one)
│   ├── 06_triggers.sql           7 triggers (coding pathway, locked model, frozen answers, audit)
│   ├── 07_seed_resources.sql     52 free learning resources (2-3 per competency)
│   ├── 08_comments.sql           descriptions of every table, column, routine and view (MS_Description)
│   ├── 09_data_dictionary.sql    9 vw_dd_* views: the DDR and ERD read live from the catalog
│   ├── 10_security.sql           careerpath_app_role: EXECUTE procedures + SELECT views, no table access
│   └── 90_demo_data.sql          OPTIONAL demo: 4 procedures, 152 sample postings, 60 synthetic respondents, 6 experts
├── scripts/                    db-install.mjs, generate-ddr.mjs, create-researcher.mjs, db-pool.mjs
├── src/
│   ├── lib/sql.ts                connection pool; call('sp_name', [...]) runs EXEC with bound parameters
│   ├── lib/account.ts            sign-in, sessions, researcher check
│   ├── lib/questionnaire.ts      reads the questionnaire, progress and results views
│   ├── app/(app)/assessment/     overview, take (QuestionnaireRunner), result/[id]
│   ├── app/(app)/admin/          researcher pages, including Database
│   ├── app/api/                  questionnaire, auth/session, experts/requests, admin/action, admin/export
│   └── components/               GrowTern UI; assessment/ and admin/ hold the study components
├── public/erd, public/docs     ERD images and the LMR/DDR/Stored Procedures PDFs shown on the Database page
├── tests/                      scoring engine (20), statistics vs SciPy (11), permissions (9), smoke test
├── tools/                      descriptions.py, make_erd.py, make_docs.py (PDFs), gform/
└── docs/                       documents above, ERD sources, CSV templates for the job postings
```

## Run it

### Mac (MacBook Air M2), recommended
1. Install Docker Desktop for Mac with Apple silicon (docs/MAC_SETUP.md, Part A).
2. Right-click `Start-System.command` → Open. The first start takes 5-15 minutes.
3. The browser opens http://localhost:3000.

`setup-mac.sh` writes `.env` with random passwords (never committed), starts the database, waits for the one-time
installer (database, encryption at rest, schema, demo data, least-privilege user) and the app. It uses SQL Server 2022
by default; `./setup-mac.sh --azure-sql` uses the Azure SQL Database container instead. If port 1433 or 3000 is busy
it picks the next free port and tells you.

### Any computer with Docker (Windows, Linux, Intel Mac)
```bash
cp .env.example .env        # then edit the three passwords
docker compose up -d --build
```

### Without Docker (Node.js on the computer, database anywhere)
Node.js 20.6 or newer. Uncomment and fill the `DB_*` lines in `.env` (see `.env.example`), then:
```bash
npm ci
node --env-file=.env scripts/db-install.mjs --demo   # as DB_ADMIN_USER: database, TDE, schema, app user
npm run build && npm start                           # http://localhost:3000 (set INSECURE_COOKIES=1 for plain http)
```
`npm run dev` also works for editing the pages.

### Logins
| Account | Login |
|---|---|
| Researcher (demo) | `researcher@demo.local` / `Researcher!2026` |
| Demo respondents | `demo001@demo.local` … `demo060@demo.local` / `demo1234` |
| Your own researcher | `docker compose run --rm --no-deps -e RESEARCHER_PASSWORD='…' app node scripts/create-researcher.mjs you@example.com "Your Name"` |

**Before real data collection** follow the checklist on the researcher dashboard, and remove the demo data:
`EXEC careerpath.sp_purge_demo_data;` (the paper does not allow invented profiles in the study).

## Deploy online (free): Vercel + Azure SQL Database

```bash
./setup-online.sh          # on your Mac with Docker Desktop running
```
It creates a free Azure SQL Database (Microsoft SQL, free offer with auto-pause), installs the schema, links the
Vercel project, sets the database settings and deploys. Vercel builds Next.js natively, so no container is needed.
Sessions are stored in the database, so the app works across Vercel's short-lived function instances. Step by step,
costs and security notes: [docs/ONLINE_SETUP.md](docs/ONLINE_SETUP.md). Pros and cons of each database option:
[docs/DATABASE_OPTIONS.md](docs/DATABASE_OPTIONS.md).

## Rubric (final defense): where to show each criterion

Everything below is also inside the system: sign in as the researcher → **Research → Database**.

| Criterion | Weight | Where |
|---|---|---|
| Use of constraints (PK, FK, UNIQUE, DEFAULT, CHECK) | 15% | 42 PK, 55 FK, 16 UNIQUE + 2 filtered unique indexes, 44 DEFAULT, 74 CHECK, all named (`pk_`, `fk_`, `uq_`, `df_`, `chk_`). *Database → Constraints*; `01_schema.sql`; `DDR.pdf`. |
| Table relationships and structure | 20% | 42 tables in 3NF; one-to-one, one-to-many, many-to-many (`course_competency_map`), ternary (`expert_ratings`), recursive (`experts.replaces_expert`). *Database → Relationships & ERD*; `LMR.pdf`. |
| Systems functionality | 15% | Questionnaire A (consent, Parts I-V), results with ranking, scores, gaps and resources; researcher pages for postings, weights, resources, respondents, validation, analysis, exports. Smoke test passes. |
| Maximize stored procedures and views | 20% | 38 procedures, 19 functions, 102 views, 7 triggers. The app's user may only EXECUTE procedures and SELECT views (*Database → Security*; `tests/permission-check.mjs`). |
| Explanation of stored procedures | 20% | `Stored_Procedures.pdf`; *Database → Stored procedures* shows purpose, parameters and source of each one. |
| Documentation (LMR, DDR) | 10% | `LMR.pdf`, `DDR.pdf` (generated from the live database); *Database → Data dictionary*. |

## Tests

```bash
# with the system running (./setup-mac.sh or docker compose up -d); run `set -a; . ./.env; set +a` first
docker compose exec -T mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$SA_PASSWORD" -C -d careerpath -i /dev/stdin < tests/sqlserver_scoring_engine_check.sql   # 20 checks
docker compose exec -T mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$SA_PASSWORD" -C -d careerpath -i /dev/stdin < tests/statistics_check.sql             # 11 checks vs SciPy
docker compose exec app node tests/permission-check.mjs                                                                                                                     # 9 checks
BASE=http://localhost:3000 bash tests/smoke_test.sh                                                                                                                         # questionnaire + every page
```
The scoring-engine and statistics checks expect the demo data.

Regenerate the documents after changing the SQL:
`docker compose run --rm --no-deps -u "$(id -u)" -v "$PWD/docs:/app/docs" app node scripts/generate-ddr.mjs`
(or `node --env-file=.env scripts/generate-ddr.mjs` outside Docker) writes DDR.md + catalog.json; then `python3 tools/make_erd.py --render` and
`python3 tools/make_docs.py` (needs `pip install reportlab`).
