/**
 * Shape of the prototype's `.data/growtern.json` store (commit b3bae03).
 * Read only by the one-off migration in src/server/migration.ts.
 */
import { promises as fs } from "node:fs";
import type { AssessmentResult } from "@/lib/scoring";

export interface LegacyProfile {
  user_id: string;
  email: string;
  full_name: string | null;
  user_type: string;
  school_or_company: string | null;
  city: string | null;
  created_at: string;
  updated_at: string;
}

export interface LegacyAttempt {
  id: string;
  user_id: string;
  pathways: string[];
  answers: Record<string, number>;
  result: AssessmentResult;
  overall_score: number;
  career_id: string;
  career_title: string;
  duration_seconds: number | null;
  created_at: string;
}

export interface LegacyExpertRequest {
  id: string;
  user_id: string;
  expert_id: string;
  pathway: string;
  attempt_id: string | null;
  preferred_mode: string;
  message: string;
  status: string;
  created_at: string;
}

export interface LegacyData {
  profiles: LegacyProfile[];
  attempts: LegacyAttempt[];
  expertRequests: LegacyExpertRequest[];
  outbox: unknown[];
}

export async function readLegacyFile(file: string): Promise<LegacyData> {
  const parsed = JSON.parse(await fs.readFile(file, "utf8")) as Partial<LegacyData>;
  return {
    profiles: parsed.profiles ?? [],
    attempts: parsed.attempts ?? [],
    expertRequests: parsed.expertRequests ?? [],
    outbox: parsed.outbox ?? [],
  };
}
