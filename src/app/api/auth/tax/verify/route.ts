import { NextResponse } from "next/server";
import { createSession, getCurrentUser, setSessionCookie, toSafeUser, type UserRow } from "@/lib/auth";
import { hashTaxId } from "@/lib/crypto";
import { getDb, logAudit } from "@/lib/db";
import { DEMO_TAX_RECORDS } from "@/lib/demo";
import { normalizeTaxId } from "@/lib/format";
import { clientKey, rateLimit, tooMany } from "@/lib/rate-limit";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Citizen sign-in with a Tax ID only.
 * In this prototype a Tax ID from the simulated registry is enough to sign in
 * and report infrastructure. No phone number or OTP is needed.
 */
export async function POST(req: Request) {
  try {
    const current = await getCurrentUser();
    if (current && current.role !== "citizen") {
      return NextResponse.json(
        { error: "Sign out of the official dashboard before you sign in as a citizen.", code: "FORBIDDEN" },
        { status: 403, headers: NO_STORE },
      );
    }

    const limit = rateLimit(`tax-login:ip:${clientKey(req)}`, 10, 10 * 60 * 1000);
    if (!limit.ok) return tooMany(limit.retryAfterSeconds, "Too many Tax ID attempts. Wait a few minutes and try again.");

    const body = (await req.json().catch(() => null)) as { taxId?: unknown } | null;
    const taxId = normalizeTaxId(typeof body?.taxId === "string" ? body.taxId : "");

    if (!taxId) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit Tax ID. Remove spaces and letters." },
        { status: 400, headers: NO_STORE },
      );
    }

    const db = getDb();
    const nowIso = new Date().toISOString();

    // PROTOTYPE ONLY: an allowlist simulates the response of a government registry API.
    // Production calls the approved KW-IRS / NRS verification endpoint instead.
    const record = DEMO_TAX_RECORDS.find((r) => r.taxId === taxId);
    if (!record) {
      logAudit(db, {
        actorId: current?.id ?? null,
        action: "tax_verification_failed",
        entityType: "tax_id",
        entityId: taxId.slice(-4),
        meta: { reason: "not_in_demo_registry", mode: "demo" },
      });
      return NextResponse.json(
        {
          error: "This Tax ID was not found in the demo registry. Use one of the demo Tax IDs shown on this page.",
          code: "NOT_FOUND",
        },
        { status: 422, headers: NO_STORE },
      );
    }

    const taxHash = hashTaxId(taxId);
    let userId: number;

    if (current) {
      // A phone-verified citizen from the hospital form links a Tax ID to the same account.
      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE users
           SET name = ?, tax_id_hash = ?, tax_id_last4 = ?, tax_verified_at = ?, tax_verified_method = 'demo_registry',
               trust_score = MIN(100, trust_score + 12)
           WHERE id = ?`,
        ).run(record.fullName, taxHash, taxId.slice(-4), nowIso, current.id);
        logAudit(db, {
          actorId: current.id,
          action: "tax_verified",
          entityType: "tax_id",
          entityId: taxId.slice(-4),
          meta: { mode: "demo_registry", name: record.fullName },
        });
      });
      tx();
      userId = current.id;
    } else {
      const existing = db
        .prepare("SELECT id FROM users WHERE tax_id_hash = ? AND role = 'citizen'")
        .get(taxHash) as { id: number } | undefined;
      if (existing) {
        userId = existing.id;
        logAudit(db, {
          actorId: userId,
          action: "tax_login",
          entityType: "tax_id",
          entityId: taxId.slice(-4),
          meta: { mode: "demo_registry" },
        });
      } else {
        const info = db
          .prepare(
            `INSERT INTO users (role, name, tax_id_hash, tax_id_last4, tax_verified_at, tax_verified_method, trust_score, created_at)
             VALUES ('citizen', ?, ?, ?, ?, 'demo_registry', 67, ?)`,
          )
          .run(record.fullName, taxHash, taxId.slice(-4), nowIso, nowIso);
        userId = Number(info.lastInsertRowid);
        logAudit(db, {
          actorId: userId,
          action: "tax_login",
          entityType: "tax_id",
          entityId: taxId.slice(-4),
          meta: { mode: "demo_registry", created: true },
        });
      }
    }

    const session = createSession(userId);
    await setSessionCookie(session.token);
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRow;
    return NextResponse.json({ ok: true, user: toSafeUser(row) }, { headers: NO_STORE });
  } catch (error) {
    console.error("tax login failed", error);
    return NextResponse.json(
      { error: "We could not sign you in with that Tax ID right now. Please try again." },
      { status: 500, headers: NO_STORE },
    );
  }
}
