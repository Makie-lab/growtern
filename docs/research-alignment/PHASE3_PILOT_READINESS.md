# Phase 3: Pilot-readiness check (local)

- Branch: `research-alignment` (from `main` at `b3bae03`). Checked on 29 November 2026.
- Scope: the whole system, from the pages to the database, run on one computer. Nothing was hosted (Phase 3.1).

## 1. Verdict

| Question | Answer |
|---|---|
| Is the system aligned with the research files? | Yes. Questionnaire A follows Appendix D word for word (185 strings checked), and the scoring follows Section 3.6.6 (41 checks against an independent Python implementation). The weights are still the provisional pilot model, as planned, until the job postings are coded. |
| Is it ready for the pilot test on a local computer? | Yes, once the adviser confirms the draft pilot consent wording (`src/data/study/consent.ts`, R10 in the paper notes). |
| Is it ready for the main data collection? | No. It needs the final posting-based model, the checked learning resources, and the deletion of the pilot data (Section 6). Answering remotely would also need hosting, which waits for your approval. |
| Are accounts private, open only to their owner? | Yes. Tested over HTTP on SQL Server 2022 and 2025 Express (Section 3). |

## 2. What was checked, from the front end to the back end

| Layer | How it was checked | Result |
|---|---|---|
| Pages | A real browser (Chromium) went through sign-up, consent, Parts I to IV, submission, results, Part V, the account page, the career path page, the report and sign-out on a phone-sized screen. | Every step worked. No script errors; the only failed request is `/favicon.ico`, which `main` lacks too. |
| API | 12 HTTP tests against the running app (`npm run test:http`). | 12 of 12 pass. |
| Workflow and privacy rules | 13 tests on each database: embedded PostgreSQL (the Supabase schema) and SQL Server (`npm run test:mssql`). | 26 of 26 pass on SQL Server 2022 Express and on SQL Server 2025 Express. |
| Scoring engine | 41 checks against `tests/scoring-check/reference_scoring.py` (16 profiles, including all-1, all-5, missing grades and ties); AHP, encryption and SUS tests. | 69 of 69 pass (`npm test`). |
| Database login | The app's login tried to create, change and drop tables, create a database, run an operating-system command, read the `sa` password hash, and grant itself more rights. | All refused. It can only read and write the study tables. |
| Researcher tools | Every command ran on a throwaway SQL Server database with 17 made-up respondents. `model:build` was compared with a separate Python implementation of Sections 3.6.1 to 3.6.4. | All worked. The model builder matched to the last digit. |
| Build | `npm run typecheck`, `npm run lint`, `npm run build`, `npm audit`. | Pass. Lint: 0 errors and 7 warnings, all in code from `main`. Audit: 0 vulnerabilities. |

Databases used: SQL Server 2022 Express (16.0.4325.4, CU28) and SQL Server 2025 Express (17.0.5065.9, CU11), both the Linux builds; Node.js 22.

## 3. Only the owner can open an account

| Attempt | Result |
|---|---|
| Open the account, questionnaire, results, Part V or report pages while signed out | Sent to sign-in |
| Call the questionnaire, export or account API while signed out | 401 |
| Send a made-up session cookie (random token, a user ID, a short value) | Treated as signed out |
| Sign in with someone's e-mail and a wrong password | Refused; same message as an unknown e-mail. The 5th wrong password locks the account for 15 minutes, even for the right password. |
| Account B opens the results, report, data download or account page | B sees only B's own data. Results and reports have no ID in the address, so there is nothing to change to reach A's. |
| Open the old addresses `/reports/<id>` or `/assessment/result/<id>` | 404, even when signed in |
| Send a request from another website (CSRF) | 403; a form-style request is refused with 415 |
| Use the cookie after sign-out | Treated as signed out (the session is deleted on the server) |
| Look at the database directly | Answers and results are encrypted (`v1.` AES-256-GCM, bound to the UUID); no answer, e-mail or name appears in `responses`; passwords are scrypt hashes; `sessions` holds only SHA-256 hashes of the tokens |
| Cookie flags | `HttpOnly`, `SameSite=Lax`, `Path=/`, 7 days; `Secure` whenever the site is served over HTTPS |

## 4. Fixes made during this phase

| Fix | Why |
|---|---|
| Next.js 16.2.10 → 16.4.6 | 16.2.10 has published critical advisories, among them unauthenticated remote code execution on Windows-hosted servers (GHSA-p293-qw3h-jr36). The local runs are likely to be on Windows. |
| `npm start` answers only on the same computer | "Hosted locally only." `npm run start:lan` exists for a trusted private network, with a warning in the setup guide. |
| Sign-in redirect accepts only addresses on this site | `/\host` and similar addresses would have led to another website after sign-in. |
| Rate limits per client and overall | On a local server a client can fake the address header; the overall limit caps what that gains. |
| Account deletion after analysis starts | With withdrawals closed, deleting an account now removes the name and e-mail and keeps the answers without any link, as Appendix D allows. |
| The report allows no scripts at all | Its own Content-Security-Policy. |
| Bootstrap top-weight check with tied weights | The result depended on the order of the competencies whenever Table 3.6 gave several of them the same weight. It now uses the B7 tie credit (R9 in the paper notes). |

## 5. Remaining risks

| Risk | Why it remains | What to do |
|---|---|---|
| Sign-up tells whether an e-mail already has an account | A standard sign-up needs to say so. Someone who knows a person's e-mail could learn that the person has an account, and so may have taken part. | Low risk on one local computer. When hosted, verify e-mail addresses by a link, with the same message either way. |
| Rate limits live in memory | They reset when the app restarts. The account lockout is stored in the database and does not reset. | Acceptable for local runs. |
| Plain HTTP | Safe on the same computer. With `start:lan`, others on the network could read the traffic. | Use `start:lan` only on a private network you control. |
| The research computer holds the key, the database and any exports | Whoever controls that computer can read the data. | Turn on full-disk encryption (BitLocker or FileVault), use an OS account password, keep the key backup apart from database backups. |
| Anyone can lock a known account for 15 minutes | Wrong passwords on purpose. | Accepted: it protects the account. The lock ends by itself. |
| Inline scripts are allowed by the page security policy | Next.js needs them. Protection against script injection rests on React's escaping; the code inserts no raw HTML. | None needed now. |
| New advisories in dependencies | They appear over time. | Run `npm audit` before the pilot and before the main collection. |
| SQL Server on Apple silicon runs through Rosetta 2 | Microsoft does not support it officially. | Prefer a Windows computer for the study. |
| PostgreSQL connections do not check the server certificate yet | Matters only when hosted on Supabase. | Turn on certificate checking as part of the hosting work. |

## 6. Before the main data collection

1. **Job postings (G6):** code at least 30 qualifying postings per pathway, assign L<sub>fw</sub>, run the kappa check on 20 postings, then `npm run model:build` (see `docs/RESEARCHER_GUIDE.md`, step 4).
2. **Resources:** check the 52 candidates and fill in `checkedOn`.
3. **Pilot data:** export it for the pilot report, then `npm run study:purge -- --pilot --with-accounts`.
4. Set `STUDY_PHASE=main`, rebuild, restart, and run `npm run study:check` until nothing blocks.
5. If respondents must answer from their own devices, hosting is needed (Supabase and a web host), with one sentence in Appendix D that names the providers (R13). This waits for your approval.

## 7. Decisions for the research team

| # | Decision | Where |
|---|---|---|
| 1 | Confirm or change the pilot consent wording | `src/data/study/consent.ts`; R10 |
| 2 | Accept the tie rules, including the bootstrap credit | R9 |
| 3 | Resolved: profile cards use complete responses (Parts I to V), as Appendix F §1.1 states | R12 |
| 4 | Paper wording for SQL Server, account details and withdrawal after analysis | R7, R8, R11 |

The suggested wording is in [PAPER_REVISION_NOTES.md](PAPER_REVISION_NOTES.md).
