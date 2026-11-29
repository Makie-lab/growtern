/**
 * Study settings from .env (read on the server; restart the app after changing them).
 *
 *   STUDY_MODE=on|off        on (default): the Experts page and consultation requests are hidden
 *                            and unreachable during the study. off: they work as on `main`.
 *   STUDY_PHASE=pilot|main   pilot (default): pilot consent wording, records tagged "pilot",
 *                            a provisional model is allowed. main: needs the final posting-based model.
 *   WITHDRAWAL_OPEN=yes|no   yes (default): respondents can withdraw and delete their answers
 *                            themselves. Set no when data analysis starts (Appendix D).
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
