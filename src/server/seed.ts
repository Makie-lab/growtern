/**
 * Reference data and local starter accounts.
 *
 * - Content (pathways, competencies, question set v1, AHP model v1), learning resources and
 *   the eight sample expert profiles are seeded on every start (idempotent).
 * - Sample experts are NOT verified (ADD §10.5): an administrator verifies them in /admin.
 * - Starter staff accounts are created only outside production, or when SEED_ADMIN_* is set.
 */
import type { Queryable } from "@/server/db/client";
import { seedContent } from "@/server/content";
import { hashPassword } from "@/server/passwords";
import { experts } from "@/data/experts";
import { resources } from "@/data/features";
import { competencyResources } from "@/data/competencyResources";

export const LOCAL_DEV_PASSWORD = "growtern-local-dev";

export async function seedResources(db: Queryable) {
  const used = new Set(Object.values(competencyResources).flat());
  for (const r of resources) {
    if (!used.has(r.id) || !r.link.startsWith("https://")) continue;
    await db.query(
      `INSERT INTO learning_resources (id, title, provider, url, category, is_free, reviewed_at)
       VALUES ($1, $2, $3, $4, $5, $6, now()) ON CONFLICT (id) DO NOTHING`,
      [r.id, r.title, r.provider, r.link, r.category, r.isFree]
    );
  }
  for (const [competencyId, ids] of Object.entries(competencyResources)) {
    for (const id of ids) {
      await db.query(
        `INSERT INTO resource_competencies (resource_id, competency_id)
         SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM learning_resources WHERE id = $1) ON CONFLICT DO NOTHING`,
        [id, competencyId]
      );
    }
  }
}

async function ensureAccount(db: Queryable, email: string, name: string, role: string, password: string): Promise<string> {
  const existing = (await db.query<{ id: string }>("SELECT id FROM accounts WHERE email = $1", [email])).rows[0];
  if (existing) return existing.id;
  return (
    await db.query<{ id: string }>(
      `INSERT INTO accounts (email, password_hash, full_name, role, email_verified_at, privacy_notice_version, privacy_consent_at)
       VALUES ($1, $2, $3, $4, now(), 'staff', now()) RETURNING id`,
      [email, await hashPassword(password), name, role]
    )
  ).rows[0].id;
}

export async function seedExperts(db: Queryable, linkAccounts: boolean, password: string) {
  for (const e of experts) {
    const accountId = linkAccounts ? await ensureAccount(db, e.email, e.name, "expert", password) : null;
    await db.query(
      `INSERT INTO experts (id, account_id, pathway_id, name, title, location, years_experience, specialties, credentials,
                            bio, languages, session_modes)
       VALUES ($1, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET account_id = COALESCE(experts.account_id, EXCLUDED.account_id)`,
      [
        e.id,
        accountId,
        e.pathway,
        e.name,
        e.title,
        e.location,
        e.yearsExperience,
        JSON.stringify(e.specialties),
        JSON.stringify(e.credentials),
        e.bio,
        JSON.stringify(e.languages),
        JSON.stringify(e.sessionModes),
      ]
    );
  }
}

export interface SeedReport {
  staffAccounts: { email: string; role: string }[];
  password: string | null;
}

export async function seedAll(db: Queryable): Promise<SeedReport> {
  await seedContent(db);
  await seedResources(db);

  const production = process.env.NODE_ENV === "production";
  const explicit = process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD;
  const seedStaff = process.env.SEED_STAFF_ACCOUNTS !== "false" && (!production || explicit);
  const password = process.env.SEED_ADMIN_PASSWORD ?? (production ? null : LOCAL_DEV_PASSWORD);
  await seedExperts(db, Boolean(seedStaff && password), password ?? "");

  const staffAccounts: { email: string; role: string }[] = [];
  if (seedStaff && password) {
    const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@growtern.local").toLowerCase();
    await ensureAccount(db, adminEmail, "Platform Administrator", "admin", password);
    await ensureAccount(db, "reviewer@growtern.local", "Model Reviewer", "reviewer", password);
    staffAccounts.push({ email: adminEmail, role: "admin" }, { email: "reviewer@growtern.local", role: "reviewer" });
    staffAccounts.push(...experts.map((e) => ({ email: e.email, role: "expert" })));
  }
  return { staffAccounts, password: seedStaff ? password : null };
}
