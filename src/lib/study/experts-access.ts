/**
 * When a respondent may see the practitioner directory (the Experts page, the experts on the
 * results page, and consultation requests).
 *
 * With STUDY_MODE=on the experts appear only after the respondent has submitted
 * Questionnaire A (Parts I to IV) and the results exist, so they cannot shape the answers
 * that are scored. With STUDY_MODE=off they are always visible, as on the main branch.
 */
import type { SqlExecutor } from "@/lib/db/client";
import { loadState } from "@/lib/study/service";
import { studyMode } from "@/lib/study/settings";

export function expertsVisible(studyModeOn: boolean, submitted: boolean): boolean {
  return !studyModeOn || submitted;
}

/** True when the account (or a visitor without one) may see the experts. */
export async function expertsUnlockedFor(db: SqlExecutor, accountId: string | null | undefined): Promise<boolean> {
  if (!studyMode()) return true;
  if (!accountId) return false;
  const state = await loadState(db, accountId);
  return expertsVisible(true, Boolean(state && state.row.status !== "in_progress" && state.results));
}

/**
 * The same check for the signed-in visitor of the current request. With STUDY_MODE=off it
 * answers without touching the database, so the public pages keep working without one.
 */
export async function expertsUnlockedForVisitor(): Promise<boolean> {
  if (!studyMode()) return true;
  const { getAccount } = await import("@/lib/auth/session");
  const { getDb } = await import("@/lib/db");
  const account = await getAccount();
  return expertsUnlockedFor(await getDb(), account?.accountId);
}
