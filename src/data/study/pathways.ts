/**
 * The four career pathways and 22 competencies of the study
 * (Chapter 2, Career Pathways; Appendix D, Questionnaire A, Part III).
 *
 * The level descriptions are copied word for word from Appendix D. If the
 * posting check (Chapter 3, Section 3.5, Phase 1 Step 1) replaces a
 * competency, change it here and keep the total at 22 items.
 */

export type PathwayId = "SD" | "TS" | "SA" | "DA";

export const PATHWAY_IDS: readonly PathwayId[] = ["SD", "TS", "SA", "DA"];

export type CompetencyCode =
  | "SD1" | "SD2" | "SD3" | "SD4" | "SD5" | "SD6"
  | "TS1" | "TS2" | "TS3" | "TS4" | "TS5" | "TS6"
  | "SA1" | "SA2" | "SA3" | "SA4" | "SA5"
  | "DA1" | "DA2" | "DA3" | "DA4" | "DA5";

export type PathwayIcon = "Code2" | "Headset" | "Workflow" | "Database";

export interface Competency {
  code: CompetencyCode;
  pathway: PathwayId;
  name: string;
  /** Level descriptions 1 to 5, exactly as in Appendix D, Part III. */
  levels: [string, string, string, string, string];
}

export interface Pathway {
  id: PathwayId;
  /** Name used in Appendix D headings. */
  name: string;
  /** Short name used in tables and charts. */
  shortName: string;
  description: string;
  icon: PathwayIcon;
  color: string;
  competencies: Competency[];
}

/** General meaning of the five levels (Appendix D, Part III; Table 3.1). */
export const GENERAL_LEVELS: [string, string, string, string, string] = [
  "I have not done this yet.",
  "I know the basics and can do simple tasks when told how.",
  "I can do common tasks with some help.",
  "I can do it on my own.",
  "I can do complex tasks and guide others.",
];

const c = (
  code: CompetencyCode,
  name: string,
  levels: [string, string, string, string, string],
): Competency => ({ code, pathway: code.slice(0, 2) as PathwayId, name, levels });

export const pathways: Pathway[] = [
  {
    id: "SD",
    name: "Software Development (including web and mobile)",
    shortName: "Software Development",
    description: "Turning user needs into programs: coding, web and mobile apps, databases in applications, testing and version control.",
    icon: "Code2",
    color: "#2342e5",
    competencies: [
      c("SD1", "Programming fundamentals and coding", [
        "I have not written programs.",
        "I can read simple code and write short class exercises.",
        "I can write small programs with loops, functions, and arrays with some help.",
        "I can build a complete program using object-oriented concepts on my own.",
        "I can design multi-module programs and help others debug their code.",
      ]),
      c("SD2", "Web and mobile application development", [
        "I have not built a web or mobile app.",
        "I can make static pages or follow a tutorial app.",
        "I can build simple app features with a framework with some help.",
        "I can build a working web or mobile app with front-end and back-end on my own.",
        "I can build and deploy full applications and guide others.",
      ]),
      c("SD3", "Database use and SQL in applications", [
        "I have not used a database in a program.",
        "I know what tables and basic SQL statements are.",
        "I can write CRUD queries for an app with some help.",
        "I can design tables and connect an app to a database on my own.",
        "I can design and optimize application databases and guide others.",
      ]),
      c("SD4", "Debugging and software testing", [
        "I do not test or debug code in a planned way.",
        "I can find simple errors using error messages.",
        "I can trace bugs and run basic test cases with some help.",
        "I can write test cases and fix most bugs on my own.",
        "I can set up testing for a project and guide others in debugging.",
      ]),
      c("SD5", "Version control and team collaboration", [
        "I have not used version control.",
        "I know what Git is and have tried basic commands.",
        "I can commit, push, and pull in a team project with some help.",
        "I can use branches and merge requests in a team on my own.",
        "I can manage a team repository and resolve conflicts for others.",
      ]),
      c("SD6", "Requirements interpretation and technical documentation", [
        "I have not worked from written requirements.",
        "I can read simple requirements and documentation.",
        "I can turn simple requirements into features and write basic notes with some help.",
        "I can turn requirements into features and write clear technical documents on my own.",
        "I can write full technical documentation and help others interpret requirements.",
      ]),
    ],
  },
  {
    id: "TS",
    name: "Technical Support",
    shortName: "Technical Support",
    description: "Helping users: installing and configuring systems, fixing hardware, software and connection problems, and handling tickets.",
    icon: "Headset",
    color: "#0e8a9a",
    competencies: [
      c("TS1", "Operating system installation and configuration", [
        "I have not installed an operating system.",
        "I know the basic steps of OS installation.",
        "I can install and configure an OS with some help or a step-by-step guide.",
        "I can install, configure, and update an OS and drivers on my own.",
        "I can prepare standard installations for many computers and guide others.",
      ]),
      c("TS2", "Hardware diagnostics and basic repair", [
        "I cannot identify computer parts.",
        "I can name main parts and their functions.",
        "I can diagnose simple hardware problems with some help.",
        "I can diagnose and replace faulty parts on my own.",
        "I can handle complex hardware problems and guide others.",
      ]),
      c("TS3", "Software and application troubleshooting", [
        "I have not troubleshot software problems.",
        "I can restart or reinstall an application when told how.",
        "I can solve common application errors with some help.",
        "I can diagnose and solve most application problems on my own.",
        "I can solve unusual software problems and write guides for others.",
      ]),
      c("TS4", "Basic network connectivity troubleshooting", [
        "I cannot check network connectivity.",
        "I know basic terms such as IP address and Wi-Fi.",
        "I can check cables, Wi-Fi, and IP settings with some help.",
        "I can find and fix common connectivity problems on my own.",
        "I can troubleshoot connectivity for a whole office and guide others.",
      ]),
      c("TS5", "Customer service communication", [
        "I am not comfortable explaining technical issues.",
        "I can explain simple issues to people I know.",
        "I can explain issues to users politely with some coaching.",
        "I can handle user concerns clearly and politely on my own.",
        "I can handle difficult users and coach others in support communication.",
      ]),
      c("TS6", "Ticketing and incident handling", [
        "I have not used a ticketing system.",
        "I know what a support ticket is.",
        "I can log and update tickets with some help.",
        "I can log, prioritize, document, and escalate tickets on my own.",
        "I can organize ticket workflows and guide others.",
      ]),
    ],
  },
  {
    id: "SA",
    name: "Systems Analysis",
    shortName: "Systems Analysis",
    description: "Connecting business needs with technology: gathering requirements, modeling processes and systems, and coordinating stakeholders.",
    icon: "Workflow",
    color: "#e2483d",
    competencies: [
      c("SA1", "Requirements elicitation and documentation", [
        "I have not gathered requirements.",
        "I know what functional requirements are.",
        "I can interview users and list requirements with some help.",
        "I can gather and document requirements clearly on my own.",
        "I can lead requirements sessions and review others' documents.",
      ]),
      c("SA2", "Business process mapping and workflow modeling", [
        "I have not drawn a process diagram.",
        "I can read flowcharts and process diagrams.",
        "I can draw a simple process diagram with some help.",
        "I can map current and proposed processes on my own.",
        "I can map complex processes and guide others.",
      ]),
      c("SA3", "System modeling with UML and user stories", [
        "I have not used UML or user stories.",
        "I know the common UML diagrams and user story format.",
        "I can draw basic UML diagrams and write user stories with some help.",
        "I can model a system with several UML diagrams and user stories on my own.",
        "I can model complex systems and review others' models.",
      ]),
      c("SA4", "Feasibility and specification evaluation", [
        "I have not compared solution options.",
        "I know what a feasibility study is.",
        "I can compare options on cost and needs with some help.",
        "I can write a feasibility comparison and check specifications on my own.",
        "I can lead solution evaluations and guide others.",
      ]),
      c("SA5", "Stakeholder communication and coordination", [
        "I am not comfortable coordinating with others.",
        "I can share updates within my own group.",
        "I can communicate with users and developers with some guidance.",
        "I can coordinate tasks and deliverables between users and developers on my own.",
        "I can lead coordination among many stakeholders and guide others.",
      ]),
    ],
  },
  {
    id: "DA",
    name: "Data (analytics and database)",
    shortName: "Data",
    description: "Working with data: SQL queries, database design, cleaning and analyzing data, and building reports and dashboards.",
    icon: "Database",
    color: "#6d4aff",
    competencies: [
      c("DA1", "SQL querying and data retrieval", [
        "I have not written SQL queries.",
        "I can write simple SELECT statements.",
        "I can write queries with joins and filters with some help.",
        "I can write queries with joins, grouping, and aggregates on my own.",
        "I can write complex and optimized queries and guide others.",
      ]),
      c("DA2", "Database design and administration", [
        "I have not designed a database.",
        "I know what tables, keys, and normalization are.",
        "I can design a small normalized database with some help.",
        "I can design databases and do basic backups and access control on my own.",
        "I can design and maintain large databases and guide others.",
      ]),
      c("DA3", "Data cleaning and preparation", [
        "I have not cleaned a dataset.",
        "I know what missing and duplicate data are.",
        "I can clean a small dataset with some help.",
        "I can detect and fix data quality problems on my own.",
        "I can design data preparation steps for others to follow.",
      ]),
      c("DA4", "Data analysis and interpretation", [
        "I have not analyzed a dataset.",
        "I can compute simple totals and averages.",
        "I can compute descriptive statistics with a tool with some help.",
        "I can analyze a dataset and explain the results on my own.",
        "I can choose suitable analyses and guide others in interpreting results.",
      ]),
      c("DA5", "Reporting and data visualization", [
        "I have not made charts or reports from data.",
        "I can make simple charts in a spreadsheet.",
        "I can build a basic report or dashboard with some help.",
        "I can build clear dashboards and reports on my own.",
        "I can design reporting solutions and guide others.",
      ]),
    ],
  },
];

export const pathwayById: Record<PathwayId, Pathway> = Object.fromEntries(
  pathways.map((p) => [p.id, p]),
) as Record<PathwayId, Pathway>;

export const competencies: Competency[] = pathways.flatMap((p) => p.competencies);

export const COMPETENCY_CODES: CompetencyCode[] = competencies.map((c) => c.code);

export const competencyByCode: Record<CompetencyCode, Competency> = Object.fromEntries(
  competencies.map((c) => [c.code, c]),
) as Record<CompetencyCode, Competency>;

export function isPathwayId(value: unknown): value is PathwayId {
  return typeof value === "string" && (PATHWAY_IDS as readonly string[]).includes(value);
}

export function isCompetencyCode(value: unknown): value is CompetencyCode {
  return typeof value === "string" && (COMPETENCY_CODES as string[]).includes(value);
}
