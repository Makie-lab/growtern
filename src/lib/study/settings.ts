/**
 * Study settings from .env (read on the server; restart the app after changing them).
 *
 *   STUDY_MODE=on|off        on (default): the Experts page and consultation requests open only
 *                            after the respondent submits Questionnaire A. off: always open.
 *   STUDY_PHASE=pilot|main   pilot (default): pilot consent wording, records tagged "pilot",
 *                            a provisional model is allowed. main: needs the final posting-based model.
 *   WITHDRAWAL_OPEN=yes|no   yes (default): respondents can withdraw and delete their answers
 *                            themselves. Set no when data analysis starts (Appendix D).
 *   PLACEHOLDER_MODE=on|off  off (default). on: the app and the researcher tools use the made-up
 *                            placeholder data: the database growtern_placeholder and the model built
 *                            from made-up postings. Set by `npm run placeholder:start`; never needed
 *                            in .env.
 */
const on = (v: string | undefined, fallback: boolean) =>
  v === undefined || v === "" ? fallback : !["0", "no", "off", "false"].includes(v.trim().toLowerCase());

export function studyMode(): boolean {
  return on(process.env.STUDY_MODE, true);
}

export function studyPhase(): "pilot" | "main" {
  return (process.env.STUDY_PHASE ?? "").trim().toLowerCase() === "main" ? "main" : "pilot";
}

export function withdrawalOpen(): boolean {
  return on(process.env.WITHDRAWAL_OPEN, true);
}

/** The SQL Server database that holds the placeholder data. The study's own database is never used for them. */
export const PLACEHOLDER_DATABASE = "growtern_placeholder";

/** Shared password of the placeholder accounts (placeholder database only). */
export const PLACEHOLDER_PASSWORD = "placeholder-pass";

export function placeholderMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return on(env.PLACEHOLDER_MODE, false);
}
