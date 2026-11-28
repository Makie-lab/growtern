import { NextResponse, type NextRequest } from "next/server";
import { getAccount } from "@/lib/account";
import { sameOrigin } from "@/lib/http";
import { call, dbMessage, isUserError, q1 } from "@/lib/sql";

export const maxDuration = 300; // the bootstrap (1,000 resamples) can take a while

/**
 * Form posts from the researcher pages. Each action is one stored procedure; the browser is sent
 * back to the page with ?ok= or ?error=. Only researcher accounts may call this.
 */
export async function POST(req: NextRequest) {
  const back = (path: string, key: "ok" | "error", msg: string) => {
    const url = new URL(path.startsWith("/admin") ? path : "/admin", req.url);
    url.searchParams.set(key, msg.slice(0, 400));
    return NextResponse.redirect(url, 303);
  };
  if (!sameOrigin(req)) return NextResponse.json({ error: "Wrong origin" }, { status: 403 });
  const account = await getAccount();
  if (account?.role !== "researcher") return NextResponse.json({ error: "Researchers only" }, { status: 403 });

  const form = await req.formData();
  const action = String(form.get("action") ?? "");
  const returnTo = String(form.get("returnTo") ?? "/admin");
  const s = (k: string) => String(form.get(k) ?? "").trim();
  const n = (k: string) => Number(form.get(k) ?? 0);
  const b = (k: string) => form.get(k) === "on" || form.get(k) === "1";

  try {
    let msg = "Saved.";
    switch (action) {
      case "import_postings": {
        const rows = await csv(form.get("file"));
        let count = 0;
        for (const [i, r] of rows.entries()) {
          try {
            await call("sp_add_posting", [r.posting_ref, (r.pathway ?? "").toUpperCase(), r.portal, r.title, r.title_keyword, r.entry_rule,
              r.employer, r.city || null, r.access_date, r.posting_date || null, r.saved_file, ["1", "yes", "true"].includes((r.is_bpo ?? "").toLowerCase()), false, null]);
            count++;
          } catch (e) {
            throw new Error(`Row ${i + 2} (${r.posting_ref ?? "?"}): ${dbMessage(e)}. ${count} rows before it were imported.`);
          }
        }
        msg = `${count} postings imported.`;
        break;
      }
      case "import_codes": {
        const byKey = new Map<string, Record<string, { code: number; level: number | null; phrase: string | null }>>();
        for (const r of await csv(form.get("file"))) {
          const key = `${r.posting_ref}|${(r.coder ?? "").toLowerCase() === "second" ? "second" : "primary"}`;
          const set = byKey.get(key) ?? {};
          set[(r.competency ?? "").toUpperCase()] = { code: Number(r.code), level: r.level === "" || r.level === undefined ? null : Number(r.level), phrase: r.phrase || null };
          byKey.set(key, set);
        }
        for (const [key, codes] of byKey) {
          const [ref, role] = key.split("|");
          const post = await q1<{ posting_id: number }>("SELECT posting_id FROM careerpath.vw_posting_list WHERE posting_ref = @p0", [ref]);
          if (!post) throw new Error(`Unknown posting_ref ${ref}`);
          const coder = await q1<{ coder_id: number }>("SELECT MIN(coder_id) AS coder_id FROM careerpath.vw_coders WHERE coder_role = @p0", [role]);
          await call("sp_code_posting", [post.posting_id, coder!.coder_id, JSON.stringify(codes)]);
        }
        msg = `${byKey.size} posting/coder code sets imported.`;
        break;
      }
      case "exclude":
        await call("sp_exclude_posting", [n("posting_id"), s("reason")]);
        msg = "Posting excluded.";
        break;
      case "build": {
        const row = await call<{ p_model_id: number }>("sp_build_model", [s("notes"), true, null]);
        msg = `Model #${row?.p_model_id} built and activated.`;
        break;
      }
      case "activate":
        await call("sp_activate_model", [n("model_id")]);
        msg = "Model activated.";
        break;
      case "bootstrap": {
        const row = await call<{ p_run_id: number }>("sp_run_bootstrap", [n("model_id"), n("resamples"), n("seed"), null]);
        msg = `Bootstrap run #${row?.p_run_id} finished.`;
        break;
      }
      case "lfw":
        for (const [k, v] of form.entries()) {
          const m = /^lfw\[([A-Z]{2}\d)\]$/.exec(k);
          if (m) await call("sp_set_framework_level", [m[1], Number(v), s(`src[${m[1]}]`)]);
        }
        msg = "Framework levels saved. Rebuild the model to recompute the required levels.";
        break;
      case "resource":
        await call("sp_verify_resource", [n("resource_id"), s("checked_on") || null, s("active") !== "0"]);
        msg = "Resource updated.";
        break;
      case "expert":
        await call("sp_register_expert", [s("code"), b("bsit"), s("band"), s("pathway"), s("title"), b("conflict"), b("consent"), b("confidentiality"), null]);
        msg = "Expert registered.";
        break;
      case "replace":
        await call("sp_replace_expert", [s("old"), s("code"), b("bsit"), s("band"), s("pathway"), s("title"), b("conflict"), b("consent"), b("confidentiality")]);
        msg = "Replacement registered; it takes over the same blocks.";
        break;
      case "select": {
        const row = await call<{ p_selection_id: number }>("sp_select_validation_profiles", [n("seed"), n("panel"), b("demo"), null]);
        msg = `Selection #${row?.p_selection_id} done. Seed and code draws are recorded.`;
        break;
      }
      case "blocks":
        await call("sp_build_block_plan", [n("panel")]);
        msg = "Block plan rebuilt.";
        break;
      case "rating":
        await call("sp_record_expert_rating", [s("profile"), s("expert"), n("sd"), n("ts"), n("sa"), n("da")]);
        msg = `Grading row saved for ${s("profile")} / ${s("expert")}.`;
        break;
      default:
        return back(returnTo, "error", "Unknown action.");
    }
    return back(returnTo, "ok", msg);
  } catch (e) {
    return back(returnTo, "error", isUserError(e) || e instanceof Error ? dbMessage(e) : "Database error.");
  }
}

/** Uploaded CSV → rows keyed by the lower-cased header. Handles quoted fields and a UTF-8 BOM. */
async function csv(file: FormDataEntryValue | null): Promise<Record<string, string>[]> {
  if (!file || typeof file === "string" || file.size === 0) throw new Error("Choose a CSV file first.");
  if (file.size > 5_000_000) throw new Error("The CSV file is larger than 5 MB.");
  const text = (await file.text()).replace(/^\uFEFF/, "");
  const lines: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); lines.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); lines.push(row); }
  const [head, ...rest] = lines.filter((l) => l.some((v) => v.trim() !== ""));
  if (!head) throw new Error("The CSV file is empty.");
  const keys = head.map((h) => h.trim().toLowerCase());
  return rest.map((l) => Object.fromEntries(keys.map((k, i) => [k, (l[i] ?? "").trim()])));
}
