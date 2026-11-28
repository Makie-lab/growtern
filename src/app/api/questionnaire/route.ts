import { NextResponse, type NextRequest } from "next/server";
import { getAccount } from "@/lib/account";
import { dbError, forbidden, sameOrigin } from "@/lib/http";
import { getAnswers, getCatalog, getProgress, PUP_GRADES } from "@/lib/questionnaire";
import { call } from "@/lib/sql";

const JOBS = ["SD", "TS", "SA", "DA", "other_it", "non_it", "not_working"];

/** The respondent's progress and saved answers (for resuming Questionnaire A). */
export async function GET() {
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const uuid = account.respondent?.respondent_uuid;
  return NextResponse.json({
    consented: Boolean(uuid),
    progress: uuid ? await getProgress(uuid) : null,
    answers: uuid ? await getAnswers(uuid) : null,
  });
}

/**
 * Saves one step of Questionnaire A through its stored procedure:
 *   consent → sp_give_consent           part1 → sp_save_demographics   part2 → sp_save_survey
 *   part3   → sp_save_self_ratings      part4 → sp_save_grades + sp_submit_assessment (the scoring engine)
 *   part5   → sp_save_sus               withdraw → sp_withdraw_respondent
 * The procedures enforce the order, the required answers and the frozen answers after submission.
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return forbidden();
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { step, data = {} } = (await req.json().catch(() => ({}))) as { step?: string; data?: Record<string, unknown> };
  const uuid = account.respondent?.respondent_uuid ?? null;
  const str = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);

  try {
    if (step === "consent") {
      const row = await call<{ p_uuid: string }>("sp_give_consent", [
        account.userId, data.eligible === true, data.participate === true, data.expertReview === true, null,
      ]);
      return NextResponse.json({ ok: true, uuid: row?.p_uuid });
    }
    if (!uuid) return NextResponse.json({ error: "Please give your consent first." }, { status: 400 });

    switch (step) {
      case "part1": {
        const status = str(data.status);
        if (!["graduating", "fresh_graduate"].includes(status)) return bad("Please choose your respondent status.");
        const job = status === "fresh_graduate" && JOBS.includes(str(data.job)) ? str(data.job) : null;
        await call("sp_save_demographics", [uuid, status, Number(data.gradMonth) || null, Number(data.gradYear) || null, job]);
        break;
      }
      case "part2": {
        const catalog = await getCatalog();
        const valid = new Set(catalog.survey.map((s) => s.item_code));
        const items = (Array.isArray(data.items) ? data.items : []).map(String).filter((c) => valid.has(c));
        await call("sp_save_survey", [uuid, items.join(","), str(data.otherChallenge), str(data.otherStrategy)]);
        break;
      }
      case "part3": {
        const ratings: Record<string, number> = {};
        for (const [code, v] of Object.entries((data.ratings as Record<string, unknown>) ?? {})) {
          const n = Number(v);
          if (/^[A-Z]{2}\d$/.test(code) && Number.isInteger(n) && n >= 1 && n <= 5) ratings[code] = n;
        }
        await call("sp_save_self_ratings", [uuid, JSON.stringify(ratings)]);
        break;
      }
      case "part4": {
        const grades: Record<string, string> = {};
        for (const [no, v] of Object.entries((data.grades as Record<string, unknown>) ?? {})) {
          const g = String(v);
          if (/^\d{1,2}$/.test(no) && (PUP_GRADES.includes(g) || g === "not_yet" || g === "not_passed")) grades[no] = g;
        }
        await call("sp_save_grades", [uuid, JSON.stringify(grades), data.confirmed === true]);
        if (data.submit === true) {
          const row = await call<{ p_assessment_id: number }>("sp_submit_assessment", [uuid, null]);
          return NextResponse.json({ ok: true, assessmentId: row?.p_assessment_id });
        }
        break;
      }
      case "part5": {
        const sus: Record<string, number> = {};
        for (const [no, v] of Object.entries((data.sus as Record<string, unknown>) ?? {})) {
          const n = Number(v);
          if (/^\d{1,2}$/.test(no) && Number.isInteger(n) && n >= 1 && n <= 5) sus[no] = n;
        }
        await call("sp_save_sus", [uuid, JSON.stringify(sus)]);
        break;
      }
      case "withdraw": {
        if (data.confirm !== "WITHDRAW") return bad('Type WITHDRAW to confirm.');
        await call("sp_withdraw_respondent", [uuid]);
        break;
      }
      default:
        return bad("Unknown step.");
    }
    return NextResponse.json({ ok: true, progress: await getProgress(uuid) });
  } catch (e) {
    return dbError(e);
  }
}

function bad(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}
