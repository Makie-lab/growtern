import { NextResponse, type NextRequest } from "next/server";
import { getAccount } from "@/lib/account";
import { q } from "@/lib/sql";
import { EXPORTS } from "@/lib/exports";


export async function GET(req: NextRequest) {
  const account = await getAccount();
  if (account?.role !== "researcher") return NextResponse.json({ error: "Researchers only" }, { status: 403 });
  const view = req.nextUrl.searchParams.get("view") ?? "";
  if (!(view in EXPORTS)) return NextResponse.json({ error: "Unknown export" }, { status: 400 });
  const rows = await q(`SELECT * FROM careerpath.${view}`); // view name comes from the whitelist above
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : typeof v === "boolean" ? String(v) : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = rows[0] ? Object.keys(rows[0]) : [];
  const body = [head.join(","), ...rows.map((r) => head.map((k) => cell(r[k])).join(","))].join("\r\n");
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return new Response(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${view}_${day}.csv"`, "Cache-Control": "no-store" },
  });
}
