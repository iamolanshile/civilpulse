import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { clearSessionCookie, destroySessionByToken, SESSION_COOKIE } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  const store = await cookies();
  destroySessionByToken(store.get(SESSION_COOKIE)?.value);
  await clearSessionCookie();
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
