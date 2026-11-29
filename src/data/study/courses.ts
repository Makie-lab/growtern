import type { CompetencyCode } from "./pathways";

/**
 * Part IV courses and their mapped competencies (Chapter 3, Table 3.3;
 * Appendix D, Part IV). Course titles follow the PUPQC BSIT curriculum
 * (2022 onward).
 */
export interface Course {
  no: number;
  title: string;
  competencies: CompetencyCode[];
}

export const courses: Course[] = [
  { no: 1, title: "COMP 002 Computer Programming 1", competencies: ["SD1"] },
  { no: 2, title: "COMP 003 Computer Programming 2", competencies: ["SD1"] },
  { no: 3, title: "COMP 009 Object Oriented Programming", competencies: ["SD1"] },
  { no: 4, title: "COMP 006 Data Structures and Algorithms", competencies: ["SD1"] },
  { no: 5, title: "COMP 016 Web Development", competencies: ["SD2"] },
  { no: 6, title: "ELEC IT-FE1 BSIT Free Elective 1 (Mobile Application Development)", competencies: ["SD2"] },
  { no: 7, title: "INTE 202 Integrative Programming and Technologies 1", competencies: ["SD2"] },
  { no: 8, title: "COMP 010 Information Management", competencies: ["SD3", "DA1", "DA2"] },
  { no: 9, title: "COMP 018 Database Administration", competencies: ["SD3", "DA1", "DA2"] },
  { no: 10, title: "ELEC IT-E1 IT Elective 1 (Systems Analysis and Design)", competencies: ["SD6", "SA1", "SA2", "SA3"] },
  { no: 11, title: "ELEC IT-FE2 BSIT Free Elective 2 (Business Analysis)", competencies: ["SA1", "SA2"] },
  { no: 12, title: "COMP 001 Introduction to Computing", competencies: ["TS2"] },
  { no: 13, title: "COMP 007 Operating Systems", competencies: ["TS1"] },
  { no: 14, title: "COMP 008 Data Communications and Networking", competencies: ["TS4"] },
  { no: 15, title: "COMP 012 Network Administration", competencies: ["TS4"] },
  { no: 16, title: "COMP 014 Quantitative Methods with Modeling and Simulation", competencies: ["DA4"] },
  { no: 17, title: "IT Elective in Data Analytics or Business Intelligence (if taken; ELEC IT-E2 to E4)", competencies: ["DA3", "DA4", "DA5"] },
];

export const COURSE_NUMBERS = courses.map((c) => c.no);

/** The PUP final grades accepted in Part IV. */
export const PUP_GRADES = ["1.00", "1.25", "1.50", "1.75", "2.00", "2.25", "2.50", "2.75", "3.00"] as const;
export type PupGrade = (typeof PUP_GRADES)[number];

/** A Part IV answer: a final grade, or one of the two "no final grade" boxes. */
export type CourseEntry = PupGrade | "not_yet" | "not_passed";

export const COURSE_ENTRY_LABELS: Record<"not_yet" | "not_passed", string> = {
  not_yet: "Not yet taken or in progress",
  not_passed: "Did not pass or not taken",
};

export function isCourseEntry(value: unknown): value is CourseEntry {
  return value === "not_yet" || value === "not_passed" || (PUP_GRADES as readonly unknown[]).includes(value);
}

/**
 * Table 3.7: 1.00 = 5.0; 1.25 to 1.50 = 4.0; 1.75 to 2.00 = 3.0;
 * 2.25 to 2.50 = 2.0; 2.75 to 3.00 = 1.0.
 */
export function convertGrade(grade: PupGrade): number {
  switch (grade) {
    case "1.00":
      return 5;
    case "1.25":
    case "1.50":
      return 4;
    case "1.75":
    case "2.00":
      return 3;
    case "2.25":
    case "2.50":
      return 2;
    case "2.75":
    case "3.00":
      return 1;
  }
}

/** Competencies that never have a mapped course (Chapter 3, 3.4 and 3.6.6). */
export const UNMAPPED_COMPETENCIES: CompetencyCode[] = ["SD4", "SD5", "TS3", "TS5", "TS6", "SA4", "SA5"];
