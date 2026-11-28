/** Only these views can be exported (no identifiers beyond the UUID / profile code). */
export const EXPORTS: Record<string, string> = {
  vw_export_validation: "Per-profile rho values for Ho1 and Ho2",
  vw_export_sus: "SUS score and item 11 per respondent (Ho3)",
  vw_survey_frequency: "Part II frequencies (Problems 1 and 2)",
  vw_active_model_weights: "AHP, direct-rating and equal weights; required levels",
  vw_model_consistency: "CR per pathway",
  vw_coder_agreement: "Inter-coder agreement",
  vw_bootstrap_summary: "Bootstrap weight intervals",
  vw_expert_means: "Mean expert rating per profile and pathway",
  vw_posting_counts: "Postings per pathway",
};
