/** Number and date formats used on the results page, the report and the career-path page. */

/** Match score S_p (0 to 5), three decimals as in Appendix F. */
export const fmtS = (S: number) => S.toFixed(3);

/** Requirement fit score RF_p (0 to 100%). */
export const fmtRF = (RF: number) => `${RF.toFixed(1)}%`;

/** Composite score, self-rating or grade score (1 to 5). */
export const fmtLevel = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));

/** A weight as a percentage. */
export const fmtWeight = (w: number) => `${(w * 100).toFixed(1)}%`;

/** Rank 1 to 4; tied pathways share the average rank (for example 1.5). */
export const fmtRank = (rank: number) => (Number.isInteger(rank) ? String(rank) : rank.toFixed(1));

/** Date and time in Philippine time. */
export function fmtDateTime(d: Date | string | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Saaty value as a fraction: 0.333… → "1/3". */
export function fmtSaaty(v: number): string {
  if (Math.abs(v - 1) < 1e-9) return "1";
  if (v > 1) return String(Math.round(v));
  return `1/${Math.round(1 / v)}`;
}
