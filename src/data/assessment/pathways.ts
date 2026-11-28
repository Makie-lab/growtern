/**
 * The four IT career pathways of the study (Chapter 1, Scope). Only display metadata lives here;
 * the competencies, AHP weights, required levels and Consistency Ratios come from the database
 * (they are derived from coded Philippine job postings by careerpath.sp_build_model).
 */
export type PathwayCode = "SD" | "TS" | "SA" | "DA";
export type PathwayId = "software-development" | "technical-support" | "systems-analysis" | "data";

export interface Pathway {
  id: PathwayId;
  code: PathwayCode;
  name: string;
  shortName: string;
  description: string;
  icon: "Code2" | "Wrench" | "Workflow" | "BarChart3";
  color: string;
}

export const pathways: Pathway[] = [
  {
    id: "software-development",
    code: "SD",
    name: "Software Development",
    shortName: "Software Dev.",
    description: "Building web and mobile applications: programming, databases in apps, testing and version control.",
    icon: "Code2",
    color: "#2563eb",
  },
  {
    id: "technical-support",
    code: "TS",
    name: "Technical Support",
    shortName: "Tech Support",
    description: "Keeping computers and users working: OS setup, hardware, troubleshooting, networks and tickets.",
    icon: "Wrench",
    color: "#0891b2",
  },
  {
    id: "systems-analysis",
    code: "SA",
    name: "Systems Analysis",
    shortName: "Systems Analysis",
    description: "Turning business needs into system specifications: requirements, process models, UML and feasibility.",
    icon: "Workflow",
    color: "#d97706",
  },
  {
    id: "data",
    code: "DA",
    name: "Data",
    shortName: "Data",
    description: "Working with data and databases: SQL, database design, cleaning, analysis and reporting.",
    icon: "BarChart3",
    color: "#7c3aed",
  },
];

export const pathwayById = Object.fromEntries(pathways.map((p) => [p.id, p])) as Record<PathwayId, Pathway>;
export const pathwayByCode = Object.fromEntries(pathways.map((p) => [p.code, p])) as Record<PathwayCode, Pathway>;

export function isPathwayId(value: string): value is PathwayId {
  return value in pathwayById;
}

/** Questionnaire A at a glance (Appendix D). */
export const QUESTIONNAIRE = {
  competencies: 22,
  courses: 17,
  partII: 20,
  minutes: "30 to 40",
};
