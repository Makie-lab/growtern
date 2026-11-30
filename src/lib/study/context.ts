/** The study context the server uses for every request: phase, model and settings from .env. */
import { modelChecksum, studyModel } from "@/data/study/model";
import type { StudyContext } from "./service";
import { placeholderMode, studyPhase, withdrawalOpen } from "./settings";

export function studyContext(): StudyContext {
  return { phase: studyPhase(), model: studyModel, modelChecksum, withdrawalOpen: withdrawalOpen(), placeholder: placeholderMode() };
}
