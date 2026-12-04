/**
 * Selection of the 30 validation profiles for Questionnaire C (Appendix F, Section 1;
 * Chapter 3, Sections 3.2 b, 3.3 and 3.5 Phase 3 Step 1). Used by `npm run study:cards`.
 *
 * §1.1  The caller passes only eligible profiles: main-phase BSIT Respondents who ticked the
 *       optional expert-review consent and completed Parts I to IV.
 * §1.2  About 15 BSIT Graduating Students and 15 BSIT Fresh Graduates where available, and no
 *       fewer than 10 from either group. If a group has fewer than 15 eligible profiles (but
 *       at least 10), all of them are used and the other group fills the remaining places.
 * §1.3  The selection waits while a group has fewer than 10 eligible profiles or both groups
 *       together have fewer than 30; recruitment continues. A gap is never filled with
 *       invented profiles.
 * §1.4  Within each group the profiles are drawn at random from a recorded seed, without
 *       looking at the system's output: only the UUID and the group are used.
 * §1.5  The codes P01 to P30 are then assigned in random order. The check that every block of
 *       the Section 5 block plan contains both groups is not done here yet.
 */
import { seededRandom } from "./ahp";

export const PROFILE_COUNT = 30;
export const GROUP_TARGET = 15;
export const GROUP_MINIMUM = 10;
export const SEED_MAX = 0xffffffff;

export type ProfileGroup = "graduating" | "fresh_graduate";

/** The groups in draw order: the seed's random numbers are used for the first group first. */
export const PROFILE_GROUPS: readonly ProfileGroup[] = ["graduating", "fresh_graduate"];

export const GROUP_NAMES: Record<ProfileGroup, string> = {
  graduating: "BSIT Graduating Students",
  fresh_graduate: "BSIT Fresh Graduates",
};

export type GroupCounts = Record<ProfileGroup, number>;

export type SelectionPlan = { ready: true; take: GroupCounts } | { ready: false; reasons: string[] };

/** How many profiles to draw from each group (§1.2), or why the selection must wait (§1.3). */
export function selectionPlan(eligible: GroupCounts): SelectionPlan {
  const reasons: string[] = [];
  for (const g of PROFILE_GROUPS) {
    const n = eligible[g];
    if (n < GROUP_MINIMUM) reasons.push(`${GROUP_NAMES[g]}: ${n} eligible; at least ${GROUP_MINIMUM} are needed (${GROUP_MINIMUM - n} more).`);
  }
  const total = eligible.graduating + eligible.fresh_graduate;
  if (total < PROFILE_COUNT) {
    reasons.push(`Both groups together: ${total} eligible; at least ${PROFILE_COUNT} are needed (${PROFILE_COUNT - total} more).`);
  }
  if (reasons.length) return { ready: false, reasons };

  // 15 from each group. A group with 10 to 14 eligible profiles gives all of them, and the other
  // group fills the rest; it has enough, because the two groups together have at least 30.
  let graduating = GROUP_TARGET;
  if (eligible.graduating < GROUP_TARGET) graduating = eligible.graduating;
  else if (eligible.fresh_graduate < GROUP_TARGET) graduating = PROFILE_COUNT - eligible.fresh_graduate;
  return { ready: true, take: { graduating, fresh_graduate: PROFILE_COUNT - graduating } };
}

export function isValidSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= SEED_MAX;
}

export interface PoolProfile {
  /** The respondent's UUID. */
  id: string;
  group: ProfileGroup;
}

export interface ProfileSelection<T extends PoolProfile> {
  seed: number;
  eligible: GroupCounts;
  take: GroupCounts;
  /** The eligible profiles of each group, in the order the draw starts from (sorted by UUID). */
  pool: Record<ProfileGroup, T[]>;
  /** The selected profiles in code order: P01, P02, ..., P30. */
  cards: (T & { code: string })[];
}

/**
 * Draw the 30 profiles and assign their codes. The pool is first sorted by UUID, so the same
 * pool and seed always give the same draw, whatever order the database returns the rows in.
 * Throws when the selection must wait; call selectionPlan first to report why.
 */
export function selectProfiles<T extends PoolProfile>(profiles: T[], seed: number): ProfileSelection<T> {
  if (!isValidSeed(seed)) throw new Error(`The seed must be a whole number from 0 to ${SEED_MAX}.`);
  const seen = new Set<string>();
  for (const p of profiles) {
    if (!PROFILE_GROUPS.includes(p.group)) throw new Error(`Profile ${p.id} has no respondent status.`);
    if (seen.has(p.id)) throw new Error(`Profile ${p.id} appears twice in the pool.`);
    seen.add(p.id);
  }
  const byId = (a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const pool = {
    graduating: profiles.filter((p) => p.group === "graduating").sort(byId),
    fresh_graduate: profiles.filter((p) => p.group === "fresh_graduate").sort(byId),
  };
  const eligible: GroupCounts = { graduating: pool.graduating.length, fresh_graduate: pool.fresh_graduate.length };
  const plan = selectionPlan(eligible);
  if (!plan.ready) throw new Error(`The selection must wait. ${plan.reasons.join(" ")}`);

  const rand = seededRandom(seed);
  const shuffle = <U>(list: U[]): U[] => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const drawn = PROFILE_GROUPS.flatMap((g) => shuffle(pool[g]).slice(0, plan.take[g]));
  const cards = shuffle(drawn).map((p, i) => ({ ...p, code: `P${String(i + 1).padStart(2, "0")}` }));
  return { seed, eligible, take: plan.take, pool, cards };
}
