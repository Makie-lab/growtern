/**
 * Informed Consent and Data Privacy Statement of Questionnaire A (Appendix D), plus the
 * pilot-test variant (Phase 2 item D2). It is shown when the account is created, before
 * Part I.
 *
 * Version 2 (November 2026) follows the research team's changes: the Challenges and
 * Strategies part was removed, Part I moved to account creation, the grades come before
 * the self-assessment, and the results recommend entry-level roles. The paper's Appendix D
 * needs the same wording (docs/research-alignment/PAPER_REVISION_NOTES.md, R14).
 *
 * Change CONSENT_VERSION whenever the wording changes, so every stored consent
 * record shows which text the respondent agreed to.
 */

export const CONSENT_VERSION = "appendix-d-2026-11-v2";
export const PILOT_CONSENT_VERSION = "pilot-2026-11-v2";

/** The research team's contact named in the consent statement (Contact section). */
export const RESEARCH_CONTACT = { name: "Kendall Xavier R. Solis", email: "kendall.x.r.solis@gmail.com" };

export const STUDY_TITLE =
  "Web-Based Career Pathway Recommendation for BSIT Graduating Students and Fresh Graduates of PUP Quezon City Using AHP-Weighted Competency Matching";

export const ORDER_OF_COMPLETION =
  "Part I (Demographic Profile) is part of creating your account, after this consent. Then answer Part II (Academic Grade Intake) and Part III (Competency Self-Assessment). When you submit Part III, the system generates your results. View your readiness ranking, your recommended career pathway and entry-level job roles, match scores, requirement fit scores, competency gaps, and the learning resources linked to your gaps. Only after you have viewed your results, answer Part IV (System Usability Scale and one additional item).";

export const CONSENT_SECTIONS: { heading: string; text: string }[] = [
  {
    heading: "Purpose of the study.",
    text: "You are invited to take part in a study by BSIT students of the Polytechnic University of the Philippines Quezon City (PUPQC). The study develops and evaluates a web-based system that ranks four IT career pathways (Software Development, Technical Support, Systems Analysis, and Data) based on competency self-ratings and academic grades, and recommends entry-level job roles in the pathway that fits you best. It also shows free learning resources linked to your largest competency gaps. Your data are used only for this purpose.",
  },
  {
    heading: "Who may take part.",
    text: "4th-year BSIT students of PUPQC enrolled this academic year (BSIT Graduating Students) and BSIT graduates of PUPQC who graduated within the last 12 months (BSIT Fresh Graduates).",
  },
  {
    heading: "Data collected.",
    text: "The details needed for your system account; your respondent status, expected or actual graduation date, and, if you are a BSIT Fresh Graduate and choose to answer, the pathway of your current job (Part I, filled in when you create your account); your final grades in the listed BSIT courses (Part II); your competency self-ratings (Part III); and your usability ratings of the system and your answer to one item on whether the results told you what to do next (Part IV). You are not asked for your student number. The system does not record which learning resources you open. The questionnaire takes about 30 to 40 minutes, including the time to view your results.",
  },
  {
    heading: "Voluntary participation.",
    text: "Taking part is voluntary. You may stop at any time without penalty. For BSIT Graduating Students, taking part is not a course requirement and has no effect on your grades or class standing. Your professors only announce the study, and they will not know whether you took part.",
  },
  {
    heading: "Who has access.",
    text: "Only the researchers can access your individual responses. Your data in the system are pseudonymized, not anonymous: your answers are stored in encrypted form and linked to a random identifier (UUID), and your account details are stored separately from your answers. Because the researchers can link the UUID to your account, your data can still be traced to you, and they are protected as personal data. Only the profile cards shown to field experts are anonymized: if you agree to the optional expert review, field experts see only a card with a short code (such as P07), your respondent status, your course grades, and your self-ratings. They do not see your name, e-mail address, student number, or UUID. Results are reported only in summary form.",
  },
  {
    heading: "How long the data are kept.",
    text: "Your data are kept until the study is completed, and are then deleted from the system and from the research files.",
  },
  {
    heading: "Your rights.",
    text: "Under the Data Privacy Act of 2012 (Republic Act No. 10173), you have the right to be informed about how your data are processed, to access your data, to have incorrect data corrected, and to withdraw your consent and have your responses removed before data analysis. You may also object to the processing of your data and file a complaint with the National Privacy Commission.",
  },
  {
    heading: "Contact.",
    text: "For questions, to exercise your rights, or to withdraw, e-mail the research team through the team lead, Kendall Xavier R. Solis, at kendall.x.r.solis@gmail.com. For data protection concerns, you may also contact the Data Protection Officer of the Polytechnic University of the Philippines.",
  },
];

export const CONSENT_BOXES = {
  eligibility:
    "I confirm that I am either (a) a 4th-year BSIT student of PUP Quezon City enrolled this academic year, or (b) a BSIT graduate of PUP Quezon City who graduated within the last 12 months. (required)",
  participation: "I have read this statement and I agree to take part in the study. (required)",
  expertReview:
    "I agree that my anonymized profile may be reviewed by field experts. (optional; you may take part even if you leave this box unchecked)",
};

/**
 * Pilot test (Chapter 3, 3.4: about 10 BSIT students who are not respondents).
 * Pilot testers cannot truthfully tick the eligibility box, so they confirm
 * that they are pilot testers instead. Draft wording for the researchers to confirm.
 */
export const PILOT_NOTICE =
  "Pilot test. You are helping the researchers check the wording and the completion time of this questionnaire before the study starts. Your answers are not part of the study's data, are never shown to field experts, and are deleted after the pilot test.";

export const PILOT_CONSENT_BOXES = {
  eligibility:
    "I confirm that I am taking part in the pilot test of this questionnaire, and that my answers are used only to check its wording and completion time. (required)",
  participation: "I have read this statement and I agree to take part in the pilot test. (required)",
};
