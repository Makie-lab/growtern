import type { CompetencyCode } from "./pathways";

/**
 * Gap-linked learning resources (Chapter 3, Section 3.5, Phase 1 Step 4):
 * two to three free resources per competency, each tagged to one competency.
 *
 * These are CANDIDATES. Before data collection the researchers open each link
 * and keep it only if, on that day, it is still open, can be used by Philippine
 * 4th-year students and fresh graduates, and is free. Record that date in
 * `checkedOn` (YYYY-MM-DD). `npm run study:check` lists the unchecked ones.
 * Links are plain anchors: the system does not record which ones are opened.
 */
export type ResourceType = "course" | "tutorial" | "documentation" | "practice" | "video";

export interface LearningResource {
  id: string;
  competency: CompetencyCode;
  title: string;
  provider: string;
  url: string;
  type: ResourceType;
  /** Date the researchers checked the resource (YYYY-MM-DD), or null if not yet checked. */
  checkedOn: string | null;
}

export const learningResources: LearningResource[] = [
  { id: "SD1-1", competency: "SD1", title: "CS50x: Introduction to Computer Science", provider: "Harvard University", url: "https://cs50.harvard.edu/x/", type: "course", checkedOn: null },
  { id: "SD1-2", competency: "SD1", title: "JavaScript Algorithms and Data Structures", provider: "freeCodeCamp", url: "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/", type: "course", checkedOn: null },
  { id: "SD1-3", competency: "SD1", title: "Interactive Python tutorial", provider: "LearnPython.org", url: "https://www.learnpython.org/", type: "practice", checkedOn: null },
  { id: "SD2-1", competency: "SD2", title: "The Odin Project (full-stack curriculum)", provider: "The Odin Project", url: "https://www.theodinproject.com/", type: "course", checkedOn: null },
  { id: "SD2-2", competency: "SD2", title: "Learn web development", provider: "MDN Web Docs", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development", type: "tutorial", checkedOn: null },
  { id: "SD2-3", competency: "SD2", title: "Android Basics with Compose", provider: "Android Developers", url: "https://developer.android.com/courses/android-basics-compose/course", type: "course", checkedOn: null },
  { id: "SD3-1", competency: "SD3", title: "SQLBolt interactive SQL lessons", provider: "SQLBolt", url: "https://sqlbolt.com/", type: "practice", checkedOn: null },
  { id: "SD3-2", competency: "SD3", title: "PostgreSQL Tutorial", provider: "PostgreSQL Tutorial", url: "https://www.postgresqltutorial.com/", type: "tutorial", checkedOn: null },
  { id: "SD3-3", competency: "SD3", title: "SQL Tutorial", provider: "W3Schools", url: "https://www.w3schools.com/sql/", type: "tutorial", checkedOn: null },
  { id: "SD4-1", competency: "SD4", title: "Debug JavaScript with Chrome DevTools", provider: "Chrome for Developers", url: "https://developer.chrome.com/docs/devtools/javascript", type: "tutorial", checkedOn: null },
  { id: "SD4-2", competency: "SD4", title: "unittest: unit testing framework", provider: "Python documentation", url: "https://docs.python.org/3/library/unittest.html", type: "documentation", checkedOn: null },
  { id: "SD4-3", competency: "SD4", title: "Quality Assurance certification", provider: "freeCodeCamp", url: "https://www.freecodecamp.org/learn/quality-assurance/", type: "course", checkedOn: null },
  { id: "SD5-1", competency: "SD5", title: "Learn Git Branching", provider: "learngitbranching.js.org", url: "https://learngitbranching.js.org/", type: "practice", checkedOn: null },
  { id: "SD5-2", competency: "SD5", title: "Pro Git book", provider: "git-scm.com", url: "https://git-scm.com/book/en/v2", type: "documentation", checkedOn: null },
  { id: "SD5-3", competency: "SD5", title: "GitHub Skills", provider: "GitHub", url: "https://skills.github.com/", type: "course", checkedOn: null },
  { id: "SD6-1", competency: "SD6", title: "Technical Writing courses", provider: "Google for Developers", url: "https://developers.google.com/tech-writing", type: "course", checkedOn: null },
  { id: "SD6-2", competency: "SD6", title: "Write the Docs guide", provider: "Write the Docs", url: "https://www.writethedocs.org/guide/", type: "documentation", checkedOn: null },
  { id: "TS1-1", competency: "TS1", title: "Install Ubuntu Desktop", provider: "Ubuntu", url: "https://ubuntu.com/tutorials/install-ubuntu-desktop", type: "tutorial", checkedOn: null },
  { id: "TS1-2", competency: "TS1", title: "Windows client deployment documentation", provider: "Microsoft Learn", url: "https://learn.microsoft.com/en-us/windows/deployment/", type: "documentation", checkedOn: null },
  { id: "TS2-1", competency: "TS2", title: "CompTIA A+ 220-1101 training course", provider: "Professor Messer", url: "https://www.professormesser.com/free-a-plus-training/220-1101/220-1101-video/220-1101-training-course/", type: "video", checkedOn: null },
  { id: "TS2-2", competency: "TS2", title: "Repair guides", provider: "iFixit", url: "https://www.ifixit.com/Guide", type: "tutorial", checkedOn: null },
  { id: "TS3-1", competency: "TS3", title: "Windows client troubleshooting documentation", provider: "Microsoft Learn", url: "https://learn.microsoft.com/en-us/troubleshoot/windows-client/welcome-windows-client", type: "documentation", checkedOn: null },
  { id: "TS3-2", competency: "TS3", title: "CompTIA A+ 220-1101 training course (troubleshooting sections)", provider: "Professor Messer", url: "https://www.professormesser.com/free-a-plus-training/220-1101/220-1101-video/220-1101-training-course/", type: "video", checkedOn: null },
  { id: "TS4-1", competency: "TS4", title: "Networking Basics", provider: "Cisco Networking Academy", url: "https://www.netacad.com/courses/networking-basics", type: "course", checkedOn: null },
  { id: "TS4-2", competency: "TS4", title: "CompTIA Network+ N10-009 training course", provider: "Professor Messer", url: "https://www.professormesser.com/network-plus/n10-009/n10-009-video/n10-009-training-course/", type: "video", checkedOn: null },
  { id: "TS5-1", competency: "TS5", title: "Customer service courses", provider: "HubSpot Academy", url: "https://academy.hubspot.com/courses/customer-service", type: "course", checkedOn: null },
  { id: "TS5-2", competency: "TS5", title: "IT service management guide", provider: "Atlassian", url: "https://www.atlassian.com/itsm", type: "tutorial", checkedOn: null },
  { id: "TS6-1", competency: "TS6", title: "Incident management guide", provider: "Atlassian", url: "https://www.atlassian.com/itsm/incident-management", type: "tutorial", checkedOn: null },
  { id: "TS6-2", competency: "TS6", title: "Service request management guide", provider: "Atlassian", url: "https://www.atlassian.com/itsm/service-request-management", type: "tutorial", checkedOn: null },
  { id: "SA1-1", competency: "SA1", title: "Product requirements guide", provider: "Atlassian", url: "https://www.atlassian.com/agile/product-management/requirements", type: "tutorial", checkedOn: null },
  { id: "SA1-2", competency: "SA1", title: "Business analysis blogs", provider: "IIBA", url: "https://www.iiba.org/business-analysis-blogs/", type: "tutorial", checkedOn: null },
  { id: "SA2-1", competency: "SA2", title: "What is BPMN?", provider: "Visual Paradigm", url: "https://www.visual-paradigm.com/guide/bpmn/what-is-bpmn/", type: "tutorial", checkedOn: null },
  { id: "SA2-2", competency: "SA2", title: "BPMN resources", provider: "BPMN.org", url: "https://www.bpmn.org/", type: "documentation", checkedOn: null },
  { id: "SA3-1", competency: "SA3", title: "What is UML?", provider: "Visual Paradigm", url: "https://www.visual-paradigm.com/guide/uml-unified-modeling-language/what-is-uml/", type: "tutorial", checkedOn: null },
  { id: "SA3-2", competency: "SA3", title: "User stories with examples", provider: "Atlassian", url: "https://www.atlassian.com/agile/project-management/user-stories", type: "tutorial", checkedOn: null },
  { id: "SA4-1", competency: "SA4", title: "What is a feasibility study?", provider: "IBM", url: "https://www.ibm.com/think/topics/feasibility-study", type: "tutorial", checkedOn: null },
  { id: "SA4-2", competency: "SA4", title: "How to conduct a feasibility study", provider: "Asana", url: "https://asana.com/resources/feasibility-study", type: "tutorial", checkedOn: null },
  { id: "SA5-1", competency: "SA5", title: "Team Playbook", provider: "Atlassian", url: "https://www.atlassian.com/team-playbook", type: "practice", checkedOn: null },
  { id: "SA5-2", competency: "SA5", title: "Team Playbook plays (workshops for alignment and communication)", provider: "Atlassian", url: "https://www.atlassian.com/team-playbook/plays", type: "practice", checkedOn: null },
  { id: "DA1-1", competency: "DA1", title: "Intro to SQL", provider: "Kaggle Learn", url: "https://www.kaggle.com/learn/intro-to-sql", type: "course", checkedOn: null },
  { id: "DA1-2", competency: "DA1", title: "SQL Tutorial for data analysis", provider: "Mode", url: "https://mode.com/sql-tutorial", type: "tutorial", checkedOn: null },
  { id: "DA1-3", competency: "DA1", title: "SQLBolt interactive SQL lessons", provider: "SQLBolt", url: "https://sqlbolt.com/", type: "practice", checkedOn: null },
  { id: "DA2-1", competency: "DA2", title: "Intro to Database Systems (CMU 15-445)", provider: "Carnegie Mellon University", url: "https://15445.courses.cs.cmu.edu/", type: "course", checkedOn: null },
  { id: "DA2-2", competency: "DA2", title: "PostgreSQL tutorial (official documentation)", provider: "PostgreSQL", url: "https://www.postgresql.org/docs/current/tutorial.html", type: "documentation", checkedOn: null },
  { id: "DA2-3", competency: "DA2", title: "PostgreSQL Tutorial", provider: "W3Schools", url: "https://www.w3schools.com/postgresql/", type: "tutorial", checkedOn: null },
  { id: "DA3-1", competency: "DA3", title: "Data Cleaning", provider: "Kaggle Learn", url: "https://www.kaggle.com/learn/data-cleaning", type: "course", checkedOn: null },
  { id: "DA3-2", competency: "DA3", title: "Pandas", provider: "Kaggle Learn", url: "https://www.kaggle.com/learn/pandas", type: "course", checkedOn: null },
  { id: "DA4-1", competency: "DA4", title: "Statistics and probability", provider: "Khan Academy", url: "https://www.khanacademy.org/math/statistics-probability", type: "course", checkedOn: null },
  { id: "DA4-2", competency: "DA4", title: "Introductory Statistics 2e", provider: "OpenStax", url: "https://openstax.org/details/books/introductory-statistics-2e", type: "documentation", checkedOn: null },
  { id: "DA5-1", competency: "DA5", title: "Data Visualization", provider: "Kaggle Learn", url: "https://www.kaggle.com/learn/data-visualization", type: "course", checkedOn: null },
  { id: "DA5-2", competency: "DA5", title: "Get started with Power BI", provider: "Microsoft Learn", url: "https://learn.microsoft.com/en-us/training/paths/get-started-power-bi/", type: "course", checkedOn: null },
  { id: "DA5-3", competency: "DA5", title: "Data Visualization certification", provider: "freeCodeCamp", url: "https://www.freecodecamp.org/learn/data-visualization/", type: "course", checkedOn: null },
];

export function resourcesFor(code: CompetencyCode): LearningResource[] {
  return learningResources.filter((r) => r.competency === code);
}
