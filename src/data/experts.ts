import type { PathwayId } from "./assessment/pathways";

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
  // ── Data ──
  {
    id: "da-maria-santos",
    pathway: "data",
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
    pathway: "data",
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
    pathway: "software-development",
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
    pathway: "software-development",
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
    pathway: "technical-support",
    name: "Ramon Garcia",
    title: "IT Support Team Lead",
    location: "Pasig City, Metro Manila",
    yearsExperience: 12,
    specialties: ["Desktop support", "Windows deployment", "Network troubleshooting"],
    credentials: ["CompTIA A+", "Cisco CCNA"],
    bio: "Leads a service desk for a BPO site and coaches new technicians on ticket handling and user communication.",
    languages: ["English", "Filipino"],
    sessionModes: ["Online", "In-person"],
    email: "ramon.garcia@example.com",
    verified: false,
  },
  {
    id: "ts-kristine-mendoza",
    pathway: "technical-support",
    name: "Kristine Mendoza",
    title: "Senior Technical Support Engineer",
    location: "Davao City, Davao del Sur",
    yearsExperience: 6,
    specialties: ["Hardware diagnostics", "Ticketing and SLAs", "Remote support"],
    credentials: ["ITIL 4 Foundation", "CompTIA Network+"],
    bio: "Supports schools and clinics in Mindanao and helps fresh graduates build troubleshooting habits.",
    languages: ["English", "Filipino", "Bisaya"],
    sessionModes: ["Online"],
    email: "kristine.mendoza@example.com",
    verified: false,
  },
  // ── Systems Analysis ──
  {
    id: "sa-paolo-delacruz",
    pathway: "systems-analysis",
    name: "Paolo Dela Cruz",
    title: "Senior Systems Analyst",
    location: "Ortigas Center, Pasig City",
    yearsExperience: 10,
    specialties: ["Requirements elicitation", "BPMN process mapping", "UML"],
    credentials: ["IIBA CBAP"],
    bio: "Analyzes core banking processes and mentors junior analysts on writing clear requirements.",
    languages: ["English", "Filipino"],
    sessionModes: ["Online", "In-person"],
    email: "paolo.delacruz@example.com",
    verified: false,
  },
  {
    id: "sa-bea-aquino",
    pathway: "systems-analysis",
    name: "Bea Aquino",
    title: "Business Systems Analyst",
    location: "Iloilo City, Iloilo",
    yearsExperience: 8,
    specialties: ["Feasibility studies", "User stories", "Stakeholder workshops"],
    credentials: ["IIBA CCBA", "PSM I"],
    bio: "Connects school and government users with development teams and guides students toward analyst roles.",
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
