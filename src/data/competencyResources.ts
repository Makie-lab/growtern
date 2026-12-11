/**
 * Reviewed mapping of competency → learning resources (ADD §4.3 "Gap to learning", §5.7).
 * Seeded into `resource_competencies`. Administrators retire links from the admin console;
 * this file only defines the initial reviewed set.
 */
export const competencyResources: Record<string, string[]> = {
  // Data Analytics
  "da-stats": ["c3", "c19", "p4", "wb9"],
  "da-sql": ["c12", "c3", "c19"],
  "da-wrangling": ["c3", "p4", "wb9", "c19"],
  "da-viz": ["c12", "c14", "c19"],
  "da-business": ["c12", "c8", "c14"],
  // Software Development
  "sd-prog": ["w2", "w1", "c6"],
  "sd-dsa": ["w2", "p10", "i1"],
  "sd-web": ["w1", "c2", "p3", "wb10", "wb8"],
  "sd-practices": ["c21", "p2", "p10", "w5"],
  "sd-dbapi": ["c6", "c18", "c20", "w1"],
  // Networking
  "nw-fund": ["c1", "w6"],
  "nw-ip": ["c1", "c4"],
  "nw-rs": ["c1", "c9"],
  "nw-svc": ["c1", "c10", "c4"],
  "nw-ops": ["c1", "w5"],
  // Cybersecurity
  "cs-grc": ["c7", "c17"],
  "cs-threats": ["c7", "w2"],
  "cs-netsec": ["c7", "c17", "c1"],
  "cs-crypto": ["c17", "c7"],
  "cs-secops": ["c7", "c17"],
};
