import { NextResponse } from "next/server";
import { createSession, setSessionCookie, toSafeUser, type UserRow } from "@/lib/auth";
import { verifyPassword } from "@/lib/crypto";
import { getDb, logAudit } from "@/lib/db";
import { clientKey, rateLimit, tooMany } from "@/lib/rate-limit";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: Request) {
  try {
    const ipLimit = rateLimit(`official-login:ip:${clientKey(req)}`, 12, 10 * 60 * 1000);
    if (!ipLimit.ok) return tooMany(ipLimit.retryAfterSeconds, "Too many login attempts. Wait a few minutes and try again.");

    const body = (await req.json().catch(() => null)) as
      | { email?: unknown; password?: unknown }
      | null;
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase().slice(0, 120) : "";
    const password = typeof body?.password === "string" ? body.password.slice(0, 200) : "";
    if (!email || !password) {
      return NextResponse.json({ error: "Enter your official email and password." }, { status: 400, headers: NO_STORE });
    }

    const emailLimit = rateLimit(`official-login:email:${email}`, 8, 10 * 60 * 1000);
    if (!emailLimit.ok) return tooMany(emailLimit.retryAfterSeconds, "Too many login attempts for this account. Wait a few minutes.");

    const db = getDb();
    const user = db
      .prepare("SELECT * FROM users WHERE lower(email) = ? AND role = 'official'")
      .get(email) as UserRow | undefined;

    if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
      logAudit(db, { action: "official_login_failed", entityType: "user", entityId: email.slice(0, 40) });
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401, headers: NO_STORE });
    }

    const session = createSession(user.id);
    await setSessionCookie(session.token);
    logAudit(db, { actorId: user.id, action: "official_login", entityType: "user", entityId: user.id });

    return NextResponse.json({ ok: true, user: toSafeUser(user) }, { headers: NO_STORE });
  } catch (error) {
    console.error("official login failed", error);
    return NextResponse.json({ error: "We could not sign you in right now. Please try again." }, { status: 500, headers: NO_STORE });
  }
}
