/**
 * Entry-level job roles of each pathway, for the career recommendation on the results.
 *
 * Source: Chapter 3, Table 3.5 (title keywords used to assign job postings to pathways), so
 * the roles are the same job titles as the postings the weights were built from. The system
 * recommends the pathway with the best match score (with ties, every pathway that shares
 * the best rank); the roles are not ranked against each other, because the model weights
 * pathways, not single job titles.
 */
import type { PathwayId } from "./pathways";

export interface Role {
  title: string;
  /** Other titles in job postings for the same kind of job. */
  alsoCalled?: string;
}

export const ROLES: Record<PathwayId, Role[]> = {
  SD: [
    { title: "Software Developer", alsoCalled: "Software Engineer, Application Developer" },
    { title: "Web Developer", alsoCalled: "Front-End, Back-End or Full-Stack Developer" },
    { title: "Programmer" },
    { title: "Mobile App Developer", alsoCalled: "Android, iOS or Flutter Developer" },
  ],
  TS: [
    { title: "IT Support Specialist", alsoCalled: "Technical Support, End-User Support" },
    { title: "Help Desk Analyst", alsoCalled: "Service Desk Analyst" },
    { title: "Desktop Support Technician" },
    { title: "IT Technician", alsoCalled: "Computer Technician" },
  ],
  SA: [
    { title: "Systems Analyst" },
    { title: "Business Systems Analyst", alsoCalled: "IT Business Analyst, Business Analyst in IT" },
    { title: "IT Analyst" },
    { title: "Requirements Analyst" },
    { title: "Functional Analyst", alsoCalled: "for software or ERP systems" },
  ],
  DA: [
    { title: "Data Analyst" },
    { title: "BI Analyst", alsoCalled: "Business Intelligence Developer, Reporting Analyst" },
    { title: "Database Administrator", alsoCalled: "Database Developer" },
    { title: "SQL Developer" },
    { title: "Junior Data Engineer" },
  ],
};

/** Entry-level postings often carry one of these words in the title (Chapter 3, posting rule 2). */
export const ENTRY_LEVEL_WORDS = ["Junior", "Associate", "Trainee", "Graduate"];

export const ROLES_SOURCE_NOTE =
  "Job titles from the entry-level postings the pathway weights were built from (Chapter 3, Table 3.5). Search job sites for these titles, often with Junior, Associate, Trainee or Graduate in the title.";
