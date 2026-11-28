#!/usr/bin/env bash
# End-to-end smoke test: a new respondent goes through Questionnaire A (consent, Parts I-V) through the
# same JSON API the pages use, then every respondent and researcher page is opened. Needs the app
# running at $BASE and a database installed with --demo.
#   BASE=http://localhost:3000 bash tests/smoke_test.sh
set -u
BASE=${BASE:-http://localhost:3000}
JAR=$(mktemp); FAIL=0
email="smoke$(date +%s)$RANDOM@test.local"

api() { # method path json -> prints "status body"
  curl -s -b "$JAR" -c "$JAR" -o /tmp/smoke.$$ -w '%{http_code}' -X "$1" "$BASE$2" -H "Origin: $BASE" -H "Content-Type: application/json" ${3:+-d "$3"}
  printf ' %s' "$(head -c 300 /tmp/smoke.$$)"
}
expect() { # label actual expected-prefix
  if [[ "$2" == "$3"* ]]; then echo "ok   $1"; else echo "FAIL $1 -> $2"; FAIL=1; fi
}
check() { # page must-contain
  local body code
  code=$(curl -s -b "$JAR" -c "$JAR" -o /tmp/page.$$ -w '%{http_code}' "$BASE/$1")
  if [ "$code" != "200" ]; then echo "FAIL $1 (HTTP $code)"; FAIL=1; return; fi
  if ! grep -q "$2" /tmp/page.$$; then echo "FAIL $1 (missing: $2)"; FAIL=1; else echo "ok   $1"; fi
}

expect "CSRF: request without Origin is refused" "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/auth/session" -H 'Content-Type: application/json' -d '{}')" "403"
expect "sign-up" "$(api POST /api/auth/session "{\"mode\":\"sign-up\",\"name\":\"Smoke Test\",\"email\":\"$email\",\"password\":\"password123\"}")" "201"
expect "Part I before consent is refused" "$(api POST /api/questionnaire '{"step":"part1","data":{"status":"graduating"}}')" "400"
expect "consent without required boxes is refused" "$(api POST /api/questionnaire '{"step":"consent","data":{"eligible":true}}')" "400"
expect "consent" "$(api POST /api/questionnaire '{"step":"consent","data":{"eligible":true,"participate":true,"expertReview":true}}')" "200"
expect "Part I" "$(api POST /api/questionnaire '{"step":"part1","data":{"status":"graduating","gradMonth":6,"gradYear":2027}}')" "200"
expect "Part II" "$(api POST /api/questionnaire '{"step":"part2","data":{"items":["C1","C9","S1"],"otherChallenge":"No laptop at home","otherStrategy":""}}')" "200"
expect "Part III with missing ratings is refused" "$(api POST /api/questionnaire '{"step":"part3","data":{"ratings":{"SD1":3}}}')" "400"
R=""; for c in SD1 SD2 SD3 SD4 SD5 SD6 TS1 TS2 TS3 TS4 TS5 TS6 SA1 SA2 SA3 SA4 SA5 DA1 DA2 DA3 DA4 DA5; do R="$R\"$c\":$(( (RANDOM % 5) + 1 )),"; done
expect "Part III" "$(api POST /api/questionnaire "{\"step\":\"part3\",\"data\":{\"ratings\":{${R%,}}}}")" "200"
G=""; for n in $(seq 1 16); do G="$G\"$n\":\"1.75\","; done; G="$G\"17\":\"not_yet\""
expect "Part IV without the confirmation box is refused" "$(api POST /api/questionnaire "{\"step\":\"part4\",\"data\":{\"grades\":{$G},\"confirmed\":false,\"submit\":true}}")" "400"
expect "Part V before results is refused" "$(api POST /api/questionnaire '{"step":"part5","data":{"sus":{"1":4}}}')" "400"
OUT=$(api POST /api/questionnaire "{\"step\":\"part4\",\"data\":{\"grades\":{$G},\"confirmed\":true,\"submit\":true}}")
expect "Part IV submit (scoring engine)" "$OUT" "200"
AID=$(echo "$OUT" | grep -o '"assessmentId":[0-9]*' | cut -d: -f2)
expect "answers frozen after submission" "$(api POST /api/questionnaire '{"step":"part1","data":{"status":"fresh_graduate","gradMonth":6,"gradYear":2026}}')" "400"
check "assessment/result/$AID" "Readiness"
check "assessment/result/$AID" "What to improve first"
S=""; for n in $(seq 1 11); do S="$S\"$n\":$(( n % 2 == 1 ? 4 : 2 )),"; done
expect "Part V after results" "$(api POST /api/questionnaire "{\"step\":\"part5\",\"data\":{\"sus\":{${S%,}}}}")" "200"
check "assessment/result/$AID" "completed every part"
check "reports/$AID" "readiness report"
check "dashboard" "Profile"
check "career-path" "Pathway ranking"
check "assessment" "Your submission"
check "" "Most ready for"
check "experts" "Technical Support"
expect "consultation request" "$(api POST /api/experts/requests '{"expertId":"sd-angela-cruz","message":"I would like advice on web development.","preferredMode":"Online"}')" "20"
check "explore" "GrowTern"
expect "respondent cannot open researcher pages" "$(curl -s -b "$JAR" -o /dev/null -w '%{http_code}' "$BASE/admin")" "307"
expect "respondent cannot export" "$(curl -s -b "$JAR" -o /dev/null -w '%{http_code}' "$BASE/api/admin/export?view=vw_export_sus")" "403"
OTHER=$((AID - 1))
expect "another respondent's result is hidden" "$(curl -s -b "$JAR" -o /dev/null -w '%{http_code}' "$BASE/assessment/result/$OTHER")" "404"
expect "sign-out" "$(api DELETE /api/auth/session)" "200"

expect "researcher sign-in (wrong password)" "$(api POST /api/auth/session '{"email":"researcher@demo.local","password":"nope"}')" "401"
expect "researcher sign-in" "$(api POST /api/auth/session '{"email":"researcher@demo.local","password":"Researcher!2026"}')" "200"
for p in "admin:Ready for data collection" "admin/postings:Inter-coder agreement" "admin/model:Consistency check" "admin/resources:Coverage" \
         "admin/respondents:Problem 1" "admin/validation:Block plan" "admin/analysis:Shapiro-Wilk" "admin/cards?expert=E1:Profile code" \
         "admin/export:CSV exports" "admin/database:Where each rubric criterion" "admin/database?tab=constraints&type=CHECK:chk_job_postings_title" \
         "admin/database?tab=relationships:one-to-one" "admin/database?tab=dictionary&table=job_postings:Inclusion rule 1" \
         "admin/database?tab=procedures&name=sp_submit_assessment:CREATE PROCEDURE careerpath.sp_submit_assessment" \
         "admin/database?tab=views&name=vw_accuracy_summary:median_rho_ahp" "admin/database?tab=triggers:tg_self_ratings_frozen" \
         "admin/database?tab=security:careerpath_app_role"; do
  check "${p%%:*}" "${p#*:}"
done
csv=$(curl -s -b "$JAR" "$BASE/api/admin/export?view=vw_export_validation" | head -2 | wc -l)
[ "$csv" -ge 2 ] && echo "ok   CSV export" || { echo "FAIL CSV export"; FAIL=1; }
code=$(curl -s -b "$JAR" -o /dev/null -w '%{http_code} %{redirect_url}' -X POST "$BASE/api/admin/action" -H "Origin: $BASE" -F action=resource -F returnTo=/admin/resources -F resource_id=1 -F checked_on=2026-11-28 -F active=1)
expect "researcher form action (verify resource)" "$code" "303"
rm -f "$JAR" /tmp/smoke.$$ /tmp/page.$$
[ $FAIL -eq 0 ] && echo "ALL SMOKE CHECKS PASSED" || { echo "SOME CHECKS FAILED"; exit 1; }
