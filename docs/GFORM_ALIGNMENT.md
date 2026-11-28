# Phase 5: Research paper ↔ system ↔ Google Form alignment

Checked November 27, 2026. Google Form: *Appendix D. Form A: Web-Based Career Pathway Recommendation Pre-Survey*
(`docs.google.com/forms/d/1vLCh8cUE2qnRb3Oq1OpeM7CmQem3Q9XPHX9KkYobwGI`), read from its public form page: 48 items.
Reference: Appendix D (Questionnaire A) of the paper, which the system implements word for word (verified in Phase 4).
Every text was compared automatically: the 20 Part II statements, the 22 competency names with their 110 level
descriptions, and the 11 Part V items.

## 1. Verdict

| Pair | Aligned 1:1? |
|---|---|
| Paper ↔ system | **Yes**, after the paper revisions of `PAPER_REVISIONS.md` (Phase 4, 64 requirements). |
| Paper ↔ Google Form | **No.** The form covers 3 of the 5 parts of Questionnaire A, describes a different population, and cannot produce the results that Part V asks respondents to rate. |
| System ↔ Google Form | **No** for the same reasons; the texts that do exist in both match except for 4 wording errors in the form. |

The texts the form shares with the paper are correct: all 20 Part II statements, all 22 competencies, 109 of the 110
level descriptions, the five general levels, and the 11 Part V items match (exceptions in section 3).

## 2. Why the form cannot stand in for Questionnaire A

The paper's method needs the system to administer Questionnaire A (Chapter 3.1: the web application shows the consent
screens, Questionnaire A, the results and the learning resources). A Google Form cannot do these steps:

1. **No grades (Part IV).** C<sub>i,p</sub> = (A<sub>i</sub> + G<sub>i</sub>)/2 needs the 17 course grades. Without them no match score, ranking
   or gap can be computed (Section 3.6.6).
2. **No results.** A form cannot compute the AHP ranking or show the gaps and resources, so Part V's instruction
   "answer only after the system has generated your results and you have viewed them" cannot be followed. SUS scores
   given before using the system do not measure the system's usability, so Ho3 would be invalid.
3. **No Part I.** Without respondent status and graduation date, the sample checks (N ≥ 50, ≥ 15 fresh graduates), the
   group descriptions and the real-world check (Section 3.6.12) are impossible.
4. **No link to the system.** Form answers cannot be joined to a respondent's system record (UUID), so they cannot be
   used for the validation profiles either.

## 3. Item-by-item comparison

Severity: **High** = changes who answers, what is measured, or a result; **Medium** = ethics/consent or data quality;
**Low** = wording.

### 3.1 Consent

| # | Appendix D / system | Google Form | Severity | Fix in the form |
|---|---|---|---|---|
| F1 | Eligibility: "a **4th-year** BSIT student of PUP Quezon City enrolled this academic year, or a BSIT graduate … within the last 12 months" | "A **3rd-year** BSIT student … enrolled this academic year or …" | **High** | Change "3rd-year" to "4th-year" (BSIT Graduating Students are 4th-year students, Chapter 1 Scope). |
| F2 | Two required consent boxes; a respondent who does not agree cannot continue | "I disagree" can be chosen for eligibility consent and participation, and the form still continues (no "submit form" branching on "I disagree") | **High** (ethics) | Use required checkboxes, or set "I disagree" → *Submit form* with *Go to section based on answer*. |
| F3 | No extra item | Extra required item "I accept the terms and conditions / I disagree" | Medium | Remove it; the two Appendix D boxes are the consent. |
| F4 | Full statement: order of completion, purpose (incl. learning resources), who may take part, data collected, voluntary participation (no effect on grades), who has access (pseudonymized, encrypted, UUID, account details stored apart, anonymized expert cards), retention, rights, contact, time (30–40 min) | Only purpose (without learning resources), retention, rights and contact; written inside the title of the first question | Medium (RA 10173: informed consent) | Paste the full Appendix D statement into the form description. |
| F5 | Not collected | The form page offers "Record my email address with my response" | Medium | Turn off email collection (Settings → Responses) or disclose it in the statement; e-mails make responses identifiable. |
| F6 | Data processed by the system's host | Data processed by Google | Medium | Disclose Google as a processor if the form collects study data (`PAPER_REVISIONS.md` C1 wording). |
| F7 | "I agree that my anonymized profile may be reviewed by field experts" (optional) | Same, optional | — | Aligned. |

### 3.2 Structure and parts

| # | Appendix D / system | Google Form | Severity | Fix |
|---|---|---|---|---|
| F8 | Part I Demographic profile: status, graduation month and year, current job pathway (fresh graduates, optional) | **Missing** | **High** | Add Part I (or use the system). |
| F9 | Part II Challenges and strategies | "Section 1" | Low | Rename to "Part II" so the numbering matches the paper and the system. |
| F10 | Part III Competency self-assessment | "Section 2" | Low | Rename to "Part III". |
| F11 | Part IV Academic grade intake: 17 courses, PUP grade or "Not yet taken or in progress" / "Did not pass or not taken", confirmation box | **Missing** | **High** | Add Part IV (or use the system). |
| F12 | Results page before Part V | **Missing** (impossible in a form) | **High** | Part V must be answered in the system after the results. |
| F13 | Part V SUS + item 11 | "Section 3", placed right after the self-ratings | **High** | Remove from the form, or move it after a step that sends respondents to the system to view their results. |

### 3.3 Part II (challenges and strategies)

| # | Appendix D / system | Google Form | Severity | Fix |
|---|---|---|---|---|
| F14 | "Leave the box blank if the statement does not apply"; zero checks allowed | Both checkbox questions are **required** (at least one box must be checked) | Medium | Make both optional. Forcing a check inflates the frequencies of Problems 1 and 2. |
| F15 | C2 "… my own level in technical **skills**." | "… technical **skill**." | Low | Add the "s". |
| F16 | 10 challenges, 10 strategies, "Others" row each | Same | — | Aligned. |

### 3.4 Part III (22 competencies)

| # | Appendix D / system | Google Form | Severity | Fix |
|---|---|---|---|---|
| F17 | Software Development has 6 competencies (SD1–SD6); 22 in total | SD6 "Requirements interpretation and technical documentation" appears **three times**: 24 rating items | **High** | Delete the two extra copies. As is, SD6 gets three ratings and the SD average is biased. |
| F18 | SD2 level 5: "… and guide **others**." | "… and guide **other**" | Low | Fix the word. |
| F19 | Headings "Systems Analysis", "Data" | "System Analysis", "Data (Analytics & Database)" | Low | Use the paper's pathway names. |
| F20 | "choose the level (1 to 5)" in the system; Appendix D: "write the number (1 to 5)" | Linear scales 1–5 without end labels | Low | Acceptable; optionally label 1 "I have not done this yet" and 5 "I can do complex tasks and guide others". |
| F21 | Other 21 competencies and their 5 level descriptions | Same text | — | Aligned. |

### 3.5 Part V (SUS and item 11)

| # | Appendix D / system | Google Form | Severity | Fix |
|---|---|---|---|---|
| F22 | "1 = Strongly Disagree to 5 = Strongly Agree" | "… 4 = Agree **to** 5 = Strongly Agree" | Low | Remove the stray "to". |
| F23 | 10 SUS items + item 11, in this order, same wording | Same | — | Aligned (but see F12–F13). |

## 4. What to do (choose one)

**Option A — recommended: the system is the only instrument; the Google Form is not used for data collection.**
No paper change is needed, because the paper already says the web application administers Questionnaire A. Share
the system's link with respondents instead of the form. If you need a Google Form at all, keep it only as a short
invitation page that links to the system (no study questions in it).

**Option B — the Google Form is used for a pilot test or instrument validation before data collection** (for example,
for your adviser or validators to review the wording). Rebuild it so that it is 1:1 with Appendix D: run
`tools/gform/FormA_aligned.gs` (section 5), which creates a new form with the full consent statement, consent
branching, Parts I–IV with the exact Appendix D wording and the 17 courses, no email collection, and a last page that
sends respondents to the system for the results and Part V. Then add one sentence to Chapter 3.5 (revision C3 below).
Do not mix pilot responses with the study data.

**Revision C3 (only for option B), Chapter 3.5, before Phase 2:** "Before data collection, Questionnaire A was
reproduced in Google Forms for a pilot test with [n] respondents who are not part of the sample; their responses were
used only to check the clarity of the items and were not included in the analysis."

## 5. Rebuilding the Google Form (option B)

1. Open https://script.google.com while signed in with the research team's Google account → **New project**.
2. Delete the sample code, paste the whole content of `tools/gform/FormA_aligned.gs`, and click **Save**.
3. Choose the function `buildFormA` and click **Run**; allow the permissions it asks for (it only creates a form).
4. The execution log prints the edit and the respondent links of the new form. Put the system's public link in the
   last page (search for `SYSTEM_URL` at the top of the script before running).
5. Check the form in preview, then delete or close the old form (Responses → turn off *Accepting responses*).

The script is generated from the system's database seed (`database/sqlserver/02_seed_reference.sql`) by
`tools/gform/make_form_script.py`, so its texts are exactly the system's Appendix D texts.

## 6. Recheck of the revised pilot form (forms.gle/LTme3mhL95yxPPt26), November 27, 2026

The form is now a **pilot form for 3rd-year BSIT students (A.Y. 2026-2027)**, so missing Parts I and IV and the
3rd-year eligibility are accepted as pilot choices.

**Fixed since the first check:** SD6 no longer repeats (22 rating items); both Part II questions are optional; the
"I accept the terms and conditions / I disagree" item became a single "I Acknowledge"; the form no longer offers
"Record my email address".

**Remaining lapses and risks**

| # | Lapse or risk | Severity | Fix |
|---|---|---|---|
| R1 | "I disagree" to taking part does not end the form; a non-consenting person can still answer every question. | High (ethics) | Question 3: ⋮ → *Go to section based on answer* → "I disagree" → *Submit form*. Or make it one required "I agree" option. |
| R2 | SUS and item 11 ask about "this system" and "the results", but pilot respondents never use the system or see results. Their answers test nothing. | High (validity) | Remove Section 3, or let testers use the system first and keep "Answer this part only after… you have viewed them". |
| R3 | The statement never says this is a pilot. It describes the main study, a "web-based system" and data "deleted from the system". Testers may think they are in the study. | Medium (informed consent) | Add at the top: "This is a pilot test of the questionnaire wording with 3rd-year BSIT students. Your answers are not part of the study's results." |
| R4 | The optional expert-review consent ("my anonymized profile may be reviewed by field experts") does not apply to pilot respondents: they never become validation profiles. | Medium | Remove the question from the pilot form. |
| R5 | The consent statement still lacks parts of Appendix D: who has access, voluntary participation, what is collected, the time needed, and that Google stores the answers. | Medium (RA 10173) | Add a short version of these paragraphs (pilot wording), including "The answers are stored in Google Forms." |
| R6 | Section 2 says "a realistic rating gives you a more useful recommendation", but the pilot gives no recommendation. | Low | Change to "…a realistic rating makes the pilot more useful." |
| R7 | The routing of the "Data (Analytics & Database)" section points to itself in the form data. | Low (check) | Open Preview and confirm that *Next* after the Data section goes to Section 3. In the editor, set "After section" to *Continue to next section*. |
| R8 | Anyone with the link can answer more than once; there is no way to remove duplicates. | Low | Ask testers to answer once, or record the number of testers and compare it with the response count. Do not turn on sign-in or email collection. |
| R9 | Response spreadsheet access: whoever is added as a form collaborator sees every answer. | Low | Share the form and its sheet only with the research team; delete the responses after the pilot report. |
| R10 | Pilot results with 3rd-year students do not describe the study population (4th-year and fresh graduates). | Low | Use the pilot only for wording and timing. Report it with revision C3, and do not merge it with study data. |
| R11 | Wording slips that remain: C2 "technical skill" → "skills"; SD2 level 5 "guide other" → "others"; "System Analysis" → "Systems Analysis"; "Data (Analytics & Database)" → "Data"; SUS line "4 = Agree to 5" → "4 = Agree, 5"; general levels 1 and 4 lack the final period; section names "Section 1/2/3" vs the paper's Parts II, III, V. | Low | Edit the texts. |
