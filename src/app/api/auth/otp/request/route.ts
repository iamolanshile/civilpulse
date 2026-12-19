import { NextResponse } from "next/server";
import { generateOtp, hashOtp, hashPhone } from "@/lib/crypto";
import { getDb, logAudit } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { clientKey, rateLimit, tooMany } from "@/lib/rate-limit";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: Request) {
  try {
    const ipLimit = rateLimit(`otp-request:ip:${clientKey(req)}`, 20, 10 * 60 * 1000);
    if (!ipLimit.ok) return tooMany(ipLimit.retryAfterSeconds);

    const body = (await req.json().catch(() => null)) as { phone?: unknown } | null;
    const phone = normalizePhone(typeof body?.phone === "string" ? body.phone : "");
    if (!phone) {
      return NextResponse.json(
        { error: "Enter a valid Nigerian mobile number, for example 0803 000 1234." },
        { status: 400, headers: NO_STORE },
      );
    }

    const phoneHash = hashPhone(phone);
    const phoneLimit = rateLimit(`otp-request:phone:${phoneHash.slice(0, 20)}`, 5, 10 * 60 * 1000);
    if (!phoneLimit.ok) {
      return tooMany(phoneLimit.retryAfterSeconds, "Too many codes requested for this number. Wait a few minutes and try again.");
    }

    const db = getDb();
    const now = new Date();
    const code = generateOtp();
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();

    const tx = db.transaction(() => {
      db.prepare(
        "UPDATE otp_codes SET consumed_at = ? WHERE phone_hash = ? AND purpose = 'phone' AND consumed_at IS NULL",
      ).run(now.toISOString(), phoneHash);
      db.prepare(
        `INSERT INTO otp_codes (phone_hash, code_hash, purpose, expires_at, created_at)
         VALUES (?, ?, 'phone', ?, ?)`,
      ).run(phoneHash, hashOtp(phone, code, "phone"), expiresAt, now.toISOString());
      logAudit(db, {
        action: "otp_requested",
        entityType: "phone",
        entityId: phone.slice(-4),
        meta: { phoneLast4: phone.slice(-4) },
      });
    });
    tx();

    return NextResponse.json(
      {
        ok: true,
        demoMode: true,
        demoCode: code,
        expiresInSeconds: 600,
        message: "Prototype mode: no SMS is sent. Use the demo code shown on screen.",
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("otp request failed", error);
    return NextResponse.json(
      { error: "We could not send a code right now. Please try again." },
      { status: 500, headers: NO_STORE },
    );
  }
}
