import { NextResponse } from "next/server";
import { createSession, setSessionCookie, toSafeUser, type UserRow } from "@/lib/auth";
import { hashOtp, hashPhone, safeEqualHex } from "@/lib/crypto";
import { getDb, logAudit } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { clientKey, rateLimit, tooMany } from "@/lib/rate-limit";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

interface OtpRow {
  id: number;
  code_hash: string;
  attempts: number;
  expires_at: string;
}

export async function POST(req: Request) {
  try {
    const ipLimit = rateLimit(`otp-verify:ip:${clientKey(req)}`, 40, 10 * 60 * 1000);
    if (!ipLimit.ok) return tooMany(ipLimit.retryAfterSeconds);

    const body = (await req.json().catch(() => null)) as
      | { phone?: unknown; code?: unknown; name?: unknown }
      | null;
    const phone = normalizePhone(typeof body?.phone === "string" ? body.phone : "");
    const code = typeof body?.code === "string" ? body.code.replace(/\D/g, "") : "";
    if (!phone) {
      return NextResponse.json({ error: "Enter a valid Nigerian mobile number." }, { status: 400, headers: NO_STORE });
    }
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400, headers: NO_STORE });
    }

    const phoneHash = hashPhone(phone);
    const phoneLimit = rateLimit(`otp-verify:phone:${phoneHash.slice(0, 20)}`, 10, 10 * 60 * 1000);
    if (!phoneLimit.ok) return tooMany(phoneLimit.retryAfterSeconds, "Too many attempts for this number. Request a new code later.");

    const db = getDb();
    const now = new Date();
    const nowIso = now.toISOString();
    const otp = db
      .prepare(
        `SELECT id, code_hash, attempts, expires_at FROM otp_codes
         WHERE phone_hash = ? AND purpose = 'phone' AND consumed_at IS NULL
         ORDER BY id DESC LIMIT 1`,
      )
      .get(phoneHash) as OtpRow | undefined;

    if (!otp || otp.expires_at <= nowIso) {
      return NextResponse.json(
        { error: "This code has expired. Request a new code." },
        { status: 400, headers: NO_STORE },
      );
    }
    if (otp.attempts >= 5) {
      return NextResponse.json(
        { error: "Too many wrong tries. Request a new code." },
        { status: 400, headers: NO_STORE },
      );
    }

    const expected = hashOtp(phone, code, "phone");
    if (!safeEqualHex(expected, otp.code_hash)) {
      db.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(otp.id);
      return NextResponse.json({ error: "That code is not correct. Check it and try again." }, { status: 400, headers: NO_STORE });
    }

    const cleanName =
      typeof body?.name === "string"
        ? body.name.trim().replace(/\s+/g, " ").slice(0, 80)
        : "";
    const safeName = cleanName.length >= 2 ? cleanName : null;

    let user: UserRow | undefined;
    const tx = db.transaction(() => {
      db.prepare("UPDATE otp_codes SET consumed_at = ? WHERE id = ?").run(nowIso, otp.id);

      user = db.prepare("SELECT * FROM users WHERE phone_hash = ?").get(phoneHash) as UserRow | undefined;
      if (!user) {
        const info = db
          .prepare(
            `INSERT INTO users (role, name, phone_hash, phone_last4, phone_verified_at, trust_score, created_at)
             VALUES ('citizen', ?, ?, ?, ?, 55, ?)`,
          )
          .run(safeName, phoneHash, phone.slice(-4), nowIso, nowIso);
        user = db.prepare("SELECT * FROM users WHERE id = ?").get(Number(info.lastInsertRowid)) as UserRow;
      } else {
        db.prepare(
          `UPDATE users
           SET phone_verified_at = COALESCE(phone_verified_at, ?),
               phone_last4 = ?,
               name = CASE WHEN (name IS NULL OR name = '') THEN ? ELSE name END
           WHERE id = ?`,
        ).run(nowIso, phone.slice(-4), safeName, user.id);
        user = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
      }
      logAudit(db, {
        actorId: user.id,
        action: "phone_verified",
        entityType: "user",
        entityId: user.id,
        meta: { phoneLast4: phone.slice(-4) },
      });
    });
    tx();

    if (!user) throw new Error("User upsert failed");
    const session = createSession(user.id);
    await setSessionCookie(session.token);

    return NextResponse.json({ ok: true, user: toSafeUser(user) }, { headers: NO_STORE });
  } catch (error) {
    console.error("otp verify failed", error);
    return NextResponse.json(
      { error: "We could not verify that code right now. Please try again." },
      { status: 500, headers: NO_STORE },
    );
  }
}
