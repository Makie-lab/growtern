/**
 * Practitioner directory: two Philippines-based experts for each of the study's four
 * pathways. A respondent sees it after submitting Questionnaire A (see
 * src/lib/study/experts-access.ts); with STUDY_MODE=off it is always visible.
 *
 * These practitioners give consultations only. They are not the field experts of
 * Questionnaire B, who rate anonymized profiles and must stay blind to the respondents,
 * so the same person must never be in both groups.
 */
import { pathways, type PathwayId } from "@/data/study/pathways";

export type { PathwayId };

export interface ExpertPathway {
  id: PathwayId;
  name: string;
  color: string;
}

export const expertPathways: ExpertPathway[] = pathways.map((p) => ({ id: p.id, name: p.shortName, color: p.color }));

export interface Expert {
  id: string;
  pathway: PathwayId;
  name: string;
  title: string;
  location: string;
  yearsExperience: number;
  specialties: string[];
  credentials: string[];
  bio: string;
  languages: string[];
  sessionModes: ("Online" | "In-person")[];
  /** Consultation requests are "emailed" here (placeholder outbox for now). */
  email: string;
  /**
   * false = sample profile. Replace with real, consenting experts (and their
   * real contact details) before launch, then set this to true.
   */
  verified: boolean;
}

/** Two Philippines-based experts per pathway. */
export const experts: Expert[] = [
  // ── Data (analytics and database) ──
  {
    id: "da-maria-santos",
    pathway: "DA",
    name: "Maria Santos",
    title: "Lead Data Analyst",
    location: "Makati City, Metro Manila",
    yearsExperience: 9,
    specialties: ["SQL", "Power BI", "Retail analytics"],
    credentials: ["Microsoft Certified: Power BI Data Analyst Associate"],
    bio: "Builds KPI dashboards for retail and fintech teams and mentors career shifters moving into analytics.",
    languages: ["English", "Filipino"],
    sessionModes: ["Online", "In-person"],
    email: "maria.santos@example.com",
    verified: false,
  },
  {
    id: "da-joseph-reyes",
    pathway: "DA",
    name: "Joseph Reyes",
    title: "Senior Data Scientist",
    location: "Cebu City, Cebu",
    yearsExperience: 7,
    specialties: ["Python", "Statistics", "Experimentation"],
    credentials: ["Google Data Analytics Certificate"],
    bio: "Designs A/B tests and forecasting models for BPO and e-commerce operations in the Visayas.",
    languages: ["English", "Filipino", "Cebuano"],
    sessionModes: ["Online"],
    email: "joseph.reyes@example.com",
    verified: false,
  },
  // ── Software Development ──
  {
    id: "sd-angela-cruz",
    pathway: "SD",
    name: "Angela Cruz",
    title: "Engineering Manager",
    location: "Bonifacio Global City, Taguig",
    yearsExperience: 11,
    specialties: ["React", "TypeScript", "Team leadership"],
    credentials: ["AWS Certified Developer – Associate"],
    bio: "Leads product teams shipping web and mobile apps; runs mock technical interviews for junior devs.",
    languages: ["English", "Filipino"],
    sessionModes: ["Online", "In-person"],
    email: "angela.cruz@example.com",
    verified: false,
  },
  {
    id: "sd-mark-villanueva",
    pathway: "SD",
    name: "Mark Villanueva",
    title: "Senior Back-end Engineer",
    location: "Quezon City, Metro Manila",
    yearsExperience: 8,
    specialties: ["Node.js", "PostgreSQL", "System design"],
    credentials: ["Oracle Certified Professional, Java SE"],
    bio: "Builds payment and logistics APIs and reviews portfolios and GitHub projects for fresh graduates.",
    languages: ["English", "Filipino"],
    sessionModes: ["Online"],
    email: "mark.villanueva@example.com",
    verified: false,
  },
  // ── Technical Support ──
  {
    id: "ts-ramon-garcia",
    pathway: "TS",
    name: "Ramon Garcia",
    title: "IT Service Desk Manager",
    location: "Pasig City, Metro Manila",
    yearsExperience: 12,
    specialties: ["Service desk operations", "ITIL", "Endpoint support"],
    credentials: ["ITIL 4 Foundation", "CompTIA A+"],
    bio: "Runs an internal service desk for a multinational and coaches new hires on troubleshooting and ticket handling.",
    languages: ["English", "Filipino"],
    sessionModes: ["Online", "In-person"],
    email: "ramon.garcia@example.com",
    verified: false,
  },
  {
    id: "ts-kristine-mendoza",
    pathway: "TS",
    name: "Kristine Mendoza",
    title: "Desktop Support Team Lead",
    location: "Davao City, Davao del Sur",
    yearsExperience: 6,
    specialties: ["Hardware diagnostics", "OS deployment", "Network connectivity"],
    credentials: ["CompTIA A+", "CompTIA Network+"],
    bio: "Leads a desktop support team in Mindanao and helps new technicians build troubleshooting habits.",
    languages: ["English", "Filipino", "Bisaya"],
    sessionModes: ["Online"],
    email: "kristine.mendoza@example.com",
    verified: false,
  },
  // ── Systems Analysis ──
  {
    id: "sa-paolo-delacruz",
    pathway: "SA",
    name: "Paolo Dela Cruz",
    title: "Lead Systems Analyst",
    location: "Ortigas Center, Pasig City",
    yearsExperience: 10,
    specialties: ["Requirements elicitation", "UML", "Core banking systems"],
    credentials: ["IIBA CCBA"],
    bio: "Leads systems analysis for core banking projects and mentors junior analysts on requirements and process mapping.",
    languages: ["English", "Filipino"],
    sessionModes: ["Online", "In-person"],
    email: "paolo.delacruz@example.com",
    verified: false,
  },
  {
    id: "sa-bea-aquino",
    pathway: "SA",
    name: "Bea Aquino",
    title: "Senior ERP Business Analyst",
    location: "Iloilo City, Iloilo",
    yearsExperience: 8,
    specialties: ["ERP implementation", "Business process mapping", "User stories"],
    credentials: ["IIBA ECBA", "Certified Scrum Product Owner"],
    bio: "Maps business processes for ERP rollouts in the Visayas and guides students toward analyst careers.",
    languages: ["English", "Filipino", "Hiligaynon"],
    sessionModes: ["Online"],
    email: "bea.aquino@example.com",
    verified: false,
  },
];

export function expertsFor(pathway: PathwayId): Expert[] {
  return experts.filter((e) => e.pathway === pathway);
}

export const expertById = new Map(experts.map((e) => [e.id, e]));
