import { getAccount } from "@/lib/account";
import { getResult } from "@/lib/questionnaire";
import { renderReport } from "@/lib/report";

/** Printable report of the signed-in respondent's own results (never shared by link). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await getAccount();
  const uuid = account?.respondent?.respondent_uuid;
  const result = uuid && /^\d+$/.test(id) ? await getResult(Number(id), uuid) : null;
  if (!result) return new Response("Not found", { status: 404 });
  return new Response(renderReport(account!.name, result), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      "X-Robots-Tag": "noindex",
      "Cache-Control": "no-store",
    },
  });
}
