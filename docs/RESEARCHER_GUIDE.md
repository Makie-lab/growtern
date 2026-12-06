# Researcher guide

How the research team runs the study with GrowTern, from the pilot test to the deletion of the data. Every command runs in the project folder (on Windows, in Command Prompt: [WINDOWS_SETUP.md, Typing commands](WINDOWS_SETUP.md#typing-commands)). Set-up is in [WINDOWS_SETUP.md](WINDOWS_SETUP.md) for Windows and [LOCAL_SETUP.md](LOCAL_SETUP.md) for Mac.

## What is stored, and who can read it

| Data | Where | Readable by |
| --- | --- | --- |
| Name, e-mail, password hash, sign-in times | table `accounts` | the researchers (database access) |
| Session token hashes | table `sessions` | nobody can use them to sign in |
| Consent flags, phase, status, timestamps, model version | table `responses`, in clear | the researchers |
| Answers to Parts I to IV and the computed results | table `responses`, encrypted (AES-256-GCM) | only with `DATA_ENCRYPTION_KEY` from `.env` |
| Link from account to UUID | table `respondent_links` | the researchers |

A respondent sees only their own data in the website. The researchers read individual responses only through the commands below.

Keep `DATA_ENCRYPTION_KEY` in one safe place (for example a password manager), apart from database backups and exports.

## Placeholder data (until the real data exist)

`npm run placeholder:create` makes a separate database, `growtern_placeholder`, with 54 made-up respondents. It then runs `study:export` and `study:cards` on them and adds six made-up field experts with their 90 readiness ratings (`exports/placeholder/`). Use it to practise the procedure and the analysis in your statistical software, and to show the system (`npm run placeholder:start`, http://localhost:3001). It never touches the study's database. Do not report any of it as study data, and never send placeholder cards to the field experts (Appendix F §1.3). Each real input replaces its placeholder as described in `docs/placeholder/README.md`. Delete everything with `npm run placeholder:remove`.

## 1. Before the pilot test

1. `npm run study:check`: settings, model, resources and database. During the pilot, the provisional model and the unchecked resources are warnings, not blockers.
2. Check `.env`: `STUDY_MODE=on`, `STUDY_PHASE=pilot`, `WITHDRAWAL_OPEN=yes`.
3. Read the pilot consent wording in `src/data/study/consent.ts` (`PILOT_NOTICE`, `PILOT_CONSENT_BOXES`). It is a draft for the pilot testers, who cannot truthfully tick the eligibility box of Appendix D; confirm or change it with the adviser.

## 2. Pilot test (Chapter 3, 3.4)

- Each tester creates an account and answers Questionnaire A. Records are tagged `pilot`.
- Completion time: `npm run study:export -- --pilot-only` writes `minutes_consent_to_submit` and `minutes_consent_to_usability` for each tester. Both start when the sign-up form (consent, Part I and account) is sent, so the time spent on that form is not included.
- Collect comments on the wording outside the system.
- If the wording of Appendix D changes after the pilot, change the text in `src/data/study/` and, for the consent, raise `CONSENT_VERSION` in `consent.ts`, so every consent record shows which text was agreed to.

## 3. After the pilot

```bash
npm run study:export -- --pilot-only      # keep for the pilot report
npm run study:purge -- --pilot --with-accounts
```

`--with-accounts` also deletes the testers' accounts. The command asks you to type `DELETE PILOT`.

## 4. The posting-based model (Sections 3.5 Phase 1, 3.6.1 to 3.6.5, 3.6.7)

### Before coding: screen the candidate postings

1. Save each tab of the candidate spreadsheet (Software Development, Technical Support, Systems Analysis, Data and "To check by hand") as CSV in `private/candidates/`. Keep the column names: `candidate_id`, `job_title`, `employer (internal only)`, `location`, `posted_date`, `experience text / evidence`, `notes`, `saved text file`, `verified`, and `pathway` on the "To check by hand" tab.
2. Screen them:

   ```bash
   npm run postings:screen -- --candidates private/candidates --worksheets
   ```

   Each row gets `keep`, `check` (the reason says what to read on the page), `repeat` (rule 4) or `drop` (rules 2 and 3) in `private/screening/screening.csv`, and the command prints the count per pathway against the minimum of 30 and the BPO share of Technical Support. The tool only reads the candidate list. It never codes a posting; confirm every `keep` and `check` row on its saved page (rule 6).
3. The run prints the readings it used. They are the research team's decisions; record them and use the same ones for all four pathways:
   - **Rule 2:** a posting counts when the minimum experience it asks for is at most 2 years (`--max-minimum-years 2`). Ranges such as "1–4 years" and "2+ years" then count.
   - **Numbered levels:** "I", "1", "L1" or "Level I" in a title count as an entry-level word only with `--numbered-levels`.
   - **Pooling:** postings "for pooling" are dropped unless `--keep-pooling` is given.
   - **LinkedIn's seniority label** ("Entry level") is not part of the title and is not used.
4. `--worksheets` writes `private/screening/to-code/SD.csv` … `DA.csv` with the `keep` and `check` rows and empty codes. Delete the rows that fail on the page, fill in the 2/1/0 codes and the stated levels, and copy the files to `private/postings/`. `model:build` refuses empty codes, so an unfinished sheet cannot become the model.

1. Copy the templates from `docs/templates/` to a folder that is **not** in Git, for example `private/` (already ignored). The repository is public: never commit postings with employer names.
2. `postings/SD.csv`, `TS.csv`, `SA.csv`, `DA.csv`: one row per qualifying posting, the code of each competency (2 required, 1 preferred, 0 not listed) and, when the posting states a level, the level in the `<code>_level` column.
3. `framework-levels.csv`: L<sub>fw</sub> of each of the 22 competencies, assigned before the postings were collected.
4. `double-coded.csv` (optional): the 20 postings coded by two coders, for Cohen's kappa.
5. Build:

   ```bash
   npm run model:build -- --postings private/postings --levels private/framework-levels.csv --kappa private/double-coded.csv --seed 20261129
   ```

   It prints F(i), the weights with their 95% bootstrap intervals, CR, L<sub>post</sub>, L<sub>fw</sub> and R for every competency, and kappa. Record the seed. Add `--dry-run` to see the result without writing it.
6. The model is written to `src/data/study/model.json` (counts and weights only, no employer names). Run `npm run build`, restart the app, and commit `model.json`.

After the main collection starts, the model must not change: the system refuses new submissions if `model.json` differs from the one the first main-phase respondents were scored with.

## 5. Learning resources (3.5 Phase 1 Step 4)

The 52 candidates in `src/data/study/resources.ts` were reachable on 29 November 2026, but they are not checked yet. For each one, open the link and keep it only if it is still open, free, and usable by Philippine 4th-year students and fresh graduates on the day you check it. Then set `checkedOn: "YYYY-MM-DD"`. Replace or remove the ones that fail, keeping two to three per competency. `npm run study:check` lists the unchecked ones; in the main phase they block the start.

## 6. Main data collection

1. `.env`: `STUDY_PHASE=main`. Then `npm run build` and restart.
2. `npm run study:check` must end with "Nothing blocks the main phase".
3. Forgotten passwords: confirm the person's identity outside the system, then `npm run account:reset-password -- person@example.com`. Give the temporary password to that person privately; they change it in **My account**.
4. While `WITHDRAWAL_OPEN=yes`, respondents can withdraw and delete their answers themselves. When data analysis starts, set `WITHDRAWAL_OPEN=no` and restart. From then on, a respondent who deletes their account removes their name and e-mail, and the answers stay in the study data with no link to them.

## 7. Export for analysis (3.5 Phase 3 Step 4)

```bash
npm run study:export
```

Written to `exports/<date-time>/` (ignored by Git):

| File | Content |
| --- | --- |
| `responses.csv` | One row per submitted main-phase response, keyed by UUID: consent and timestamps, Part I (profile), Part II (grades), Part III (self-ratings, with the straight-lining flag), S<sub>p</sub>, RF<sub>p</sub> and rank of each pathway, the recommended pathway, and Part IV (SUS items, SUS score, item 11). No name or e-mail. `minutes_consent_to_submit` starts at the sign-up, where the consent is given. |
| `baselines.csv` | The same respondents scored with direct-rating weights, equal weights, self-ratings only, grades first, and grade weights 0.3 and 0.7. |
| `key.csv` | UUID → name and e-mail. Personal data: keep it apart from the other files. |

Ranks: 1 is best; tied pathways share the average rank (for example 1.5). Scores are given to 6 decimals, the precision at which ties are decided.

## 8. Profile cards for Questionnaire C (Appendix F)

```bash
npm run study:cards -- --seed 20261205
```

Choose the seed yourselves before you run the command. The command follows Appendix F, Section 1:

- **Eligible (§1.1):** main-phase respondents who ticked the expert-review box and completed Parts I to IV.
- **Group sizes (§1.2):** 15 BSIT Graduating Students and 15 BSIT Fresh Graduates. If a group has only 10 to 14 eligible profiles, all of them are used, and the other group fills the 30 places.
- **Waiting (§1.3):** while a group has fewer than 10 eligible profiles, or both groups together fewer than 30, the command writes nothing and says how many more are needed. Recruitment continues; a gap is never filled with invented profiles.
- **Draw (§1.4, §1.5):** within each group the profiles are drawn at random from the seed, using only the UUID and the group, never the system's scores. The codes P01 to P30 are then assigned in random order.

`cards.csv` (code, status, course grades, self-ratings) goes to the field experts. `cards-key.csv`, `system-scores.csv` and `selection-log.txt` stay with the researchers, so the experts remain blind to the system's output. `selection-log.txt` records the seed, the eligible pool and the numbers drawn; keep it with the research files. Run the selection once: drawing again with another seed after seeing the system's scores would break §1.4. The block check of §1.5 (every block of the block plan contains both groups) is not done by the command yet, so check it before the cards are sent.

## 9. End of the study (Appendix D, "How long the data are kept")

```bash
npm run study:purge -- --all
```

It deletes every response and every account (type `DELETE ALL` to confirm). Then delete the `exports/` folder and every copy of `key.csv`, the database backups, and finally `DATA_ENCRYPTION_KEY` and its backup copies.
