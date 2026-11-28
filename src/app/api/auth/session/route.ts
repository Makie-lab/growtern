import { NextResponse, type NextRequest } from "next/server";
import { endSession, getAccount, hashPassword, startSession, userTypeOf, verifyLogin } from "@/lib/account";
import { dbError, forbidden, sameOrigin } from "@/lib/http";
import { call } from "@/lib/sql";

export async function GET() {
  try {
    const account = await getAccount();
    return NextResponse.json({
      account: account
        ? { email: account.email, name: account.name, role: account.role, userType: userTypeOf(account) }
        : null,
    });
  } catch {
    return NextResponse.json({ account: null });
  }
}

/** Sign in ({ email, password }) or create an account ({ name, email, password, mode: "sign-up" }). */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return forbidden();
  const body = (await req.json().catch(() => ({}))) as { mode?: string; name?: string; email?: string; password?: string };
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
    return NextResponse.json({ error: "Enter a valid e-mail address." }, { status: 400 });
  }
  try {
    if (body.mode === "sign-up") {
      const name = String(body.name ?? "").trim().slice(0, 80);
      if (!name) return NextResponse.json({ error: "Enter your name." }, { status: 400 });
      if (password.length < 8) return NextResponse.json({ error: "The password needs at least 8 characters." }, { status: 400 });
      const row = await call<{ p_account_id: number }>("sp_register_account", [email, name, await hashPassword(password), "respondent", null]);
      await startSession(row!.p_account_id);
      return NextResponse.json({ ok: true }, { status: 201 });
    }
    const accountId = await verifyLogin(email, password);
    if (!accountId) return NextResponse.json({ error: "Wrong e-mail or password." }, { status: 401 });
    await startSession(accountId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return dbError(e);
  }
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return forbidden();
  await endSession().catch(() => undefined);
  return NextResponse.json({ ok: true });
}
