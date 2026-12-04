# Placeholder data

Made-up data that let the whole study run before the real data exist: job postings, respondents, profile cards and field-expert ratings. Everything here is labelled as placeholder. **None of it is study data.** Do not report it in Chapter 4, and never send placeholder cards to the field experts: Appendix F §1.3 forbids invented profiles in the study itself.

## What is in this folder

| File | What it is |
|---|---|
| `postings/SD.csv`, `TS.csv`, `SA.csv`, `DA.csv` | 38 made-up postings per pathway (the paper's collection target), coded 2 (required), 1 (preferred) or 0 (not listed), with a stated level for about a third of the listings. Every `posting_id` starts with `PLACEHOLDER`. No employer names. |
| `framework-levels.csv` | Made-up L<sub>fw</sub> values (2 or 3) for the 22 competencies. |
| `double-coded.csv` | A made-up second coder on 5 postings per pathway (110 code pairs), for the kappa check. |

The placeholder model `src/data/study/model.placeholder.json` was built from these files:

```bash
npm run model:build -- --postings docs/placeholder/postings --levels docs/placeholder/framework-levels.csv --kappa docs/placeholder/double-coded.csv --placeholder --seed 20261129
```

All four matrices pass the consistency check (CR 0.007 to 0.015), and the made-up kappa is 0.90. `model:build` refuses postings whose ID starts with `PLACEHOLDER` unless `--placeholder` is given, so made-up postings can never become the study's model.

## Respondents, cards and expert ratings

```bash
npm run placeholder:create
```

This makes a separate SQL Server database, `growtern_placeholder`, next to the study's database, which it never touches. It fills the database with:

- 54 made-up respondents: 50 complete (35 BSIT Graduating Students and 15 BSIT Fresh Graduates, the paper's minimum sample) and 4 incomplete. 44 of the complete ones ticked the expert-review box, and one gives the same self-rating to all 22 competencies (the straight-lining flag).
- Answers to Parts I to IV scored with the placeholder model, in the order of the system: the consent and Part I with the account, then Part II (grades) and Part III (self-ratings). Each made-up sitting takes 25 to 36 minutes from the consent to Part IV.

Then it runs the real researcher tools on them and writes to `exports/placeholder/` (not in Git):

| Folder | Content |
|---|---|
| `export/` | `npm run study:export`: `responses.csv`, `baselines.csv`, `key.csv` |
| `cards/` | `npm run study:cards` with seed 20261205: the 30 profiles (Appendix F §1), the key file, the system's scores and the selection log |
| `experts/` | Six made-up field experts (`expert-panel.csv`, the Questionnaire B screening without names) and their 90 readiness ratings (`expert-ratings.csv`, one grading row per profile and expert, Appendix F §3). The assignment follows the Appendix F §5 table for six experts: expert e rates blocks e, e + 1 and e + 2, so every profile has exactly three ratings. |

The made-up experts read only the cards, as Questionnaire B requires. Their ratings are the card's average competency level per pathway, plus a small personal leniency and random noise. That is close to how the system scores, so they agree with it more than real experts may. The placeholder data show the format and the procedure, not the results to expect.

## Seeing it in the system

```bash
npm run build                # once
npm run placeholder:start    # http://localhost:3001
```

On Windows, double-click `3-Start-Placeholder.cmd` instead (or run `npm run start:local -- --placeholder` on a Mac). It also creates the placeholder data the first time.

Sign in as `respondent01@placeholder.invalid` to `respondent54@placeholder.invalid` with the password `placeholder-pass`. Every page shows a "Placeholder data" banner, and the results and the career-path page say that the weights come from made-up postings. The study's own app (`npm start`, http://localhost:3000) keeps the study's database and model; the placeholder accounts do not exist there.

## Replacing it with the real data

| Placeholder | Real data |
|---|---|
| Made-up postings in this folder | The coded postings (Job Posting Extraction Sheet), kept outside Git, for example in `private/`. Then `npm run model:build -- --postings private/postings --levels private/framework-levels.csv --kappa private/double-coded.csv` (without `--placeholder`) writes the study's model to `src/data/study/model.json`. Run `npm run build` and restart. |
| Made-up respondents in `growtern_placeholder` | The real respondents answer Questionnaire A in the study's database (`npm start`). |
| `exports/placeholder/cards/` | `npm run study:cards -- --seed <your seed>` on the real responses, after the main collection. |
| `exports/placeholder/experts/` | The real experts' Questionnaire B forms, collected outside the system, entered in the same grading-row layout. |

When the real data are in, delete the placeholder database and files with `npm run placeholder:remove`.
