import { NextResponse } from "next/server";
import { getCurrentUser, toSafeUser, type UserRow } from "@/lib/auth";
import { hashTaxId } from "@/lib/crypto";
import { getDb, logAudit } from "@/lib/db";
import { DEMO_TAX_RECORDS } from "@/lib/demo";
import { normalizeName, normalizeTaxId } from "@/lib/format";
import { rateLimit, tooMany } from "@/lib/rate-limit";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Verify your phone number first.", code: "PHONE_REQUIRED" },
        { status: 401, headers: NO_STORE },
      );
    }
    if (user.role !== "citizen" || !user.phoneVerified) {
      return NextResponse.json(
        { error: "Verify your phone number first.", code: "PHONE_REQUIRED" },
        { status: 403, headers: NO_STORE },
      );
    }

    const limit = rateLimit(`tax-verify:user:${user.id}`, 6, 10 * 60 * 1000);
    if (!limit.ok) return tooMany(limit.retryAfterSeconds, "Too many Tax ID attempts. Wait a few minutes and try again.");

    const body = (await req.json().catch(() => null)) as
      | { taxId?: unknown; fullName?: unknown }
      | null;
    const taxId = normalizeTaxId(typeof body?.taxId === "string" ? body.taxId : "");
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim().replace(/\s+/g, " ").slice(0, 100) : "";

    if (!taxId) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit Tax ID. Remove spaces and letters." },
        { status: 400, headers: NO_STORE },
      );
    }
    if (fullName.length < 3) {
      return NextResponse.json(
        { error: "Enter your full name as it appears on your tax record." },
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
        actorId: user.id,
        action: "tax_verification_failed",
        entityType: "tax_id",
        entityId: taxId.slice(-4),
        meta: { reason: "not_in_demo_registry", mode: "demo" },
      });
      return NextResponse.json(
        {
          error: "This Tax ID was not found in the demo registry. Use one of the demo identities shown on this page.",
          code: "NOT_FOUND",
        },
        { status: 422, headers: NO_STORE },
      );
    }

    if (normalizeName(fullName) !== normalizeName(record.fullName)) {
      logAudit(db, {
        actorId: user.id,
        action: "tax_verification_failed",
        entityType: "tax_id",
        entityId: taxId.slice(-4),
        meta: { reason: "name_mismatch", mode: "demo" },
      });
      return NextResponse.json(
        {
          error: "The name does not match the demo tax record. Enter the name exactly as shown for the demo identity.",
          code: "NAME_MISMATCH",
        },
        { status: 422, headers: NO_STORE },
      );
    }

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE users
         SET name = ?, tax_id_hash = ?, tax_id_last4 = ?, tax_verified_at = ?, tax_verified_method = 'demo_registry',
             trust_score = MIN(100, trust_score + 12)
         WHERE id = ?`,
      ).run(record.fullName, hashTaxId(taxId), taxId.slice(-4), nowIso, user.id);
      logAudit(db, {
        actorId: user.id,
        action: "tax_verified",
        entityType: "tax_id",
        entityId: taxId.slice(-4),
        meta: { mode: "demo_registry", name: record.fullName },
      });
    });
    tx();

    const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
    return NextResponse.json({ ok: true, user: toSafeUser(updated) }, { headers: NO_STORE });
  } catch (error) {
    console.error("tax verify failed", error);
    return NextResponse.json(
      { error: "We could not verify that Tax ID right now. Please try again." },
      { status: 500, headers: NO_STORE },
    );
  }
}
