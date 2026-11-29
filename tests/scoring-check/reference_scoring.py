#!/usr/bin/env python3
"""
Independent reference implementation of the scoring rules in Chapter 3, Section 3.6.6
(and the Appendix D, Part IV scoring rule), written separately from the TypeScript
engine so the two can be compared (Section 3.5, Phase 1 Step 6: "the system's results
must match the spreadsheet to three decimal places").

Usage:  python3 tests/scoring-check/reference_scoring.py
Writes: tests/scoring-check/expected.json  (expected values for both models)
        tests/scoring-check/scoring_check.csv  (the same numbers, one row per profile,
        pathway and competency, for opening in a spreadsheet)
Only the Python standard library is used.
"""
import csv
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))

# Table 3.3 (course number -> mapped competencies)
COURSE_MAP = {
    1: ["SD1"], 2: ["SD1"], 3: ["SD1"], 4: ["SD1"],
    5: ["SD2"], 6: ["SD2"], 7: ["SD2"],
    8: ["SD3", "DA1", "DA2"], 9: ["SD3", "DA1", "DA2"],
    10: ["SD6", "SA1", "SA2", "SA3"], 11: ["SA1", "SA2"],
    12: ["TS2"], 13: ["TS1"], 14: ["TS4"], 15: ["TS4"],
    16: ["DA4"], 17: ["DA3", "DA4", "DA5"],
}
# Table 3.7
GRADE_SCORE = {"1.00": 5.0, "1.25": 4.0, "1.50": 4.0, "1.75": 3.0, "2.00": 3.0,
               "2.25": 2.0, "2.50": 2.0, "2.75": 1.0, "3.00": 1.0}
ORDER = ["SD", "TS", "SA", "DA"]


def composite(ratings, grades):
    out = {}
    for code, a in ratings.items():
        scores = [GRADE_SCORE[grades[str(no)]] for no, comps in COURSE_MAP.items()
                  if code in comps and grades[str(no)] in GRADE_SCORE]
        g = sum(scores) / len(scores) if scores else None
        c = a if g is None else (a + g) / 2.0
        out[code] = {"A": a, "G": g, "C": c}
    return out


def score(profile, model):
    comp = composite(profile["ratings"], profile["grades"])
    rows = []
    for pid in ORDER:
        mp = next(p for p in model["pathways"] if p["id"] == pid)
        s = 0.0
        rf = 0.0
        gaps = []
        details = []
        for mc in mp["competencies"]:
            w = mc["weight"]
            r = mc["requiredLevel"]
            c = comp[mc["code"]]["C"]
            s += w * c
            rf += w * min(c / r, 1.0)
            deficit = max(0.0, r - c)
            details.append({"code": mc["code"], "C": c, "deficit": deficit, "weightedGap": w * deficit})
            if deficit > 1e-9:
                gaps.append((w * deficit, w, mc["code"]))
        order = [mc["code"] for mc in mp["competencies"]]
        gaps.sort(key=lambda g: (-round(g[0], 6), -round(g[1], 6), order.index(g[2])))
        rows.append({"pathway": pid, "S": s, "RF": 100.0 * rf, "topGaps": [g[2] for g in gaps[:3]], "competencies": details})
    keyed = [round(r["S"], 6) for r in rows]
    for i, r in enumerate(rows):
        higher = sum(1 for k in keyed if k > keyed[i])
        equal = sum(1 for k in keyed if k == keyed[i])
        r["rank"] = higher + (equal + 1) / 2.0
    return {"composites": comp, "pathways": rows}


def main():
    profiles = json.load(open(os.path.join(HERE, "profiles.json")))
    models = {
        "test": json.load(open(os.path.join(HERE, "test-model.json"))),
        "provisional": json.load(open(os.path.join(ROOT, "src", "data", "study", "model.provisional.json"))),
    }
    expected = {name: {p["id"]: score(p, m) for p in profiles} for name, m in models.items()}
    with open(os.path.join(HERE, "expected.json"), "w") as f:
        json.dump(expected, f, indent=1)
    with open(os.path.join(HERE, "scoring_check.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["model", "profile", "pathway", "S_p", "RF_p", "rank", "top_gaps", "competency", "A", "G", "C", "deficit", "weighted_gap"])
        for name, per in expected.items():
            for pid, res in per.items():
                for row in res["pathways"]:
                    for d in row["competencies"]:
                        comp = res["composites"][d["code"]]
                        w.writerow([name, pid, row["pathway"], f"{row['S']:.6f}", f"{row['RF']:.6f}", row["rank"],
                                    " ".join(row["topGaps"]), d["code"], comp["A"],
                                    "" if comp["G"] is None else f"{comp['G']:.6f}", f"{d['C']:.6f}",
                                    f"{d['deficit']:.6f}", f"{d['weightedGap']:.6f}"])
    print(f"expected values written for {len(profiles)} profiles x {len(models)} models")


if __name__ == "__main__":
    main()
