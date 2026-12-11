/** Access audit trail (ADD §4.6 sharing and reports, §7.7, TC13–TC14). */
import type { Queryable } from "@/server/db/client";

export async function audit(
  db: Queryable,
  entry: {
    actorId: string | null;
    action: string;
    resourceType: string;
    resourceId: string | null;
    decision: "allow" | "deny";
    reason?: string;
  }
): Promise<void> {
  await db.query(
    `INSERT INTO access_audit (actor_id, action, resource_type, resource_id, decision, reason)
     VALUES ($1::uuid, $2, $3, $4, $5, $6)`,
    [entry.actorId, entry.action, entry.resourceType, entry.resourceId, entry.decision, entry.reason ?? null]
  );
}
