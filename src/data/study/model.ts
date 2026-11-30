import { createHash } from "node:crypto";
import modelFile from "./model.json";
import placeholderFile from "./model.placeholder.json";
import { placeholderMode } from "@/lib/study/settings";
import { pathways, type CompetencyCode, type PathwayId } from "./pathways";

/**
 * The weight model that the scoring engine reads (Chapter 3, Section 3.1).
 *
 * `model.json` is written by the researchers' script `npm run model:build` from the
 * coded job postings (Sections 3.6.1 to 3.6.5 and 3.6.7), before any graduate data
 * are collected, and is not changed afterward. Until the postings are coded, the file
 * holds a PROVISIONAL model (equal weights, required level 3) for the pilot test only.
 *
 * `model.placeholder.json` is built the same way from the made-up postings in
 * docs/placeholder. It is used only in placeholder mode (PLACEHOLDER_MODE=on, set by
 * `npm run placeholder:start`), with the placeholder database.
 */

export interface ModelCompetency {
  code: CompetencyCode;
  /** AHP weight w_i,p (Section 3.6.3). */
  weight: number;
  /** Direct-rating weight (Section 3.6.7), for the researchers' comparison only. */
  directRatingWeight: number;
  /** Equal weight 1/m (Section 3.6.7), for the researchers' comparison only. */
  equalWeight: number;
  /** Required level R_i,p, 2 to 4 (Section 3.6.5). */
  requiredLevel: number;
  /** Posting frequency score F(i), or null in the provisional model. */
  F: number | null;
  /** Number of postings that list the competency (code 1 or 2). */
  listings: number | null;
  Lpost: number | null;
  Lfw: number | null;
  /** 95% bootstrap interval of the AHP weight. */
  weightInterval?: [number, number] | null;
}

export interface ModelPathway {
  id: PathwayId;
  /** Qualifying postings coded for the pathway. */
  postings: number | null;
  matrix: number[][];
  lambdaMax: number;
  ci: number;
  cr: number;
  /** Share of bootstrap resamples that keep the same top-weighted competency. */
  sameTopShare?: number | null;
  competencies: ModelCompetency[];
}

export interface StudyModel {
  version: string;
  /** provisional: equal weights for the pilot; placeholder: made-up postings; final: the study's postings. */
  kind: "provisional" | "placeholder" | "final";
  createdAt: string;
  description: string;
  bootstrap?: { resamples: number; seed: number } | null;
  pathways: ModelPathway[];
}

/** Checks that a model lists the 22 competencies in order, with weights adding up to 1 and levels 2 to 4. */
export function validateModel(model: StudyModel): StudyModel {
  if (!["provisional", "placeholder", "final"].includes(model.kind)) throw new Error("model.json: kind must be provisional, placeholder or final");
  for (const p of pathways) {
    const mp = model.pathways.find((x) => x.id === p.id);
    if (!mp) throw new Error(`model.json: pathway ${p.id} is missing`);
    const codes = p.competencies.map((c) => c.code);
    const got = mp.competencies.map((c) => c.code);
    if (codes.join() !== got.join()) throw new Error(`model.json: ${p.id} must list ${codes.join(", ")} in this order`);
    for (const key of ["weight", "directRatingWeight", "equalWeight"] as const) {
      const sum = mp.competencies.reduce((s, c) => s + c[key], 0);
      if (Math.abs(sum - 1) > 1e-6) throw new Error(`model.json: ${p.id} ${key}s add up to ${sum}, not 1`);
    }
    for (const c of mp.competencies) {
      if (!Number.isInteger(c.requiredLevel) || c.requiredLevel < 2 || c.requiredLevel > 4) {
        throw new Error(`model.json: ${c.code} required level must be 2, 3 or 4`);
      }
    }
  }
  return model;
}

export const studyModel: StudyModel = validateModel((placeholderMode() ? placeholderFile : modelFile) as StudyModel);
if (placeholderMode() && studyModel.kind !== "placeholder") throw new Error("model.placeholder.json must hold a placeholder model");

/** SHA-256 of the model, stored with every response so a changed model is detected (Phase 2, B9). */
export const modelChecksum: string = createHash("sha256").update(JSON.stringify(studyModel)).digest("hex");

export function modelPathway(id: PathwayId): ModelPathway {
  return studyModel.pathways.find((p) => p.id === id)!;
}
