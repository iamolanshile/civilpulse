import { NextResponse } from "next/server";
import { analyzeReport, type AiPriorReport } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import {
  prepareEvidence,
  MAX_EVIDENCE_FILES,
  MAX_EVIDENCE_TOTAL_BYTES,
} from "@/lib/evidence";
import { makeRef, normalizeName, todayInLagos } from "@/lib/format";
import {
  HOSPITAL_CATEGORY_KEYS,
  HOSPITAL_DEPARTMENTS,
  INFRA_CATEGORY_KEYS,
  INFRA_TYPES,
  KWARA_LGAS,
  PRIORITY_LABELS,
  REPORTER_TYPES,
  SEVERITIES,
} from "@/lib/labels";
import { rateLimit, tooMany } from "@/lib/rate-limit";
import type { HospitalRatings, ReportKind } from "@/lib/types";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };
const DAY_MS = 86_400_000;
const DIMENSION_KEYS = ["professionalism", "cleanliness", "waitingTime", "facilityCondition"] as const;

function cleanText(value: unknown, max = 200): string {
  return typeof value === "string" ? value.trim().replace(/[ \t]+/g, " ").slice(0, max) : "";
}

function validatePastDate(value: string, today: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Enter a valid date.";
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(ms)) return "Enter a valid date.";
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (ms > todayMs) return "The date cannot be in the future.";
  if (todayMs - ms > 366 * DAY_MS) return "The date must be within the last 12 months.";
  return null;
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Verify your identity before sending a report.", code: "AUTH_REQUIRED" },
        { status: 401, headers: NO_STORE },
      );
    }
    if (user.role !== "citizen") {
      return NextResponse.json(
        { error: "Sign in as a citizen to send a report.", code: "FORBIDDEN" },
        { status: 403, headers: NO_STORE },
      );
    }

    const limit = rateLimit(`report-create:user:${user.id}`, 8, 10 * 60 * 1000);
    if (!limit.ok) return tooMany(limit.retryAfterSeconds, "You have sent several reports in a short time. Wait a few minutes before trying again.");

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Report data could not be read." }, { status: 400, headers: NO_STORE });
    }

    const errors: string[] = [];
    const kind: ReportKind | null =
      body.kind === "hospital" ? "hospital" : body.kind === "infrastructure" ? "infrastructure" : null;
    if (!kind) errors.push("Choose a report type.");

    const narrative = typeof body.narrative === "string" ? body.narrative.trim() : "";
    if (narrative.length < 25) errors.push("Tell us what happened in at least 25 characters.");
    if (narrative.length > 2000) errors.push("Keep the report under 2,000 characters.");

    const issueCategory = cleanText(body.issueCategory, 40);
    const validCategories: readonly string[] =
      kind === "hospital" ? HOSPITAL_CATEGORY_KEYS : INFRA_CATEGORY_KEYS;
    if (!validCategories.includes(issueCategory)) errors.push("Choose the main issue.");

    const today = todayInLagos();
    const db = getDb();

    let facilityId: number | null = null;
    let facilitySlug: string | null = null;
    let assetName = "";
    let assetKey = "";
    let lga: string | null = null;
    let department: string | null = null;
    let reporterType: string | null = null;
    let visitDate: string | null = null;
    let locationDetail: string | null = null;
    let overallRating: number | null = null;
    let ratings: HospitalRatings | null = null;
    let wouldRecommend: boolean | null = null;
    let severity: string | null = null;
    let assetType: string | null = null;

    if (kind === "hospital") {
      const slugInput = cleanText(body.facilitySlug, 80);
      if (slugInput === "other") {
        assetName = cleanText(body.assetName, 120);
        if (assetName.length < 3) errors.push("Enter the name of the public hospital.");
        assetKey = `other:${normalizeName(assetName)}`;
        const lgaInput = cleanText(body.lga, 40);
        if (!(KWARA_LGAS as readonly string[]).includes(lgaInput)) errors.push("Choose the LGA of the hospital.");
        lga = lgaInput || null;
      } else {
        const facility = db
          .prepare("SELECT id, slug, name, lga FROM facilities WHERE slug = ? AND kind = 'hospital'")
          .get(slugInput) as { id: number; slug: string; name: string; lga: string } | undefined;
        if (!facility) {
          errors.push("Choose a hospital from the list.");
        } else {
          facilityId = facility.id;
          facilitySlug = facility.slug;
          assetName = facility.name;
          assetKey = facility.slug;
          lga = facility.lga;
        }
      }

      department = cleanText(body.department, 60);
      if (!(HOSPITAL_DEPARTMENTS as readonly string[]).includes(department)) {
        errors.push("Choose the department you visited.");
        department = null;
      }

      reporterType = cleanText(body.reporterType, 20);
      if (!REPORTER_TYPES.some((r) => r.value === reporterType)) {
        errors.push("Tell us if you were a patient, visitor or caregiver.");
      }

      visitDate = cleanText(body.visitDate, 10);
      const dateError = validatePastDate(visitDate, today);
      if (dateError) errors.push(`Visit date: ${dateError}`);

      const rating = typeof body.overallRating === "number" ? Math.round(body.overallRating) : 0;
      if (rating < 1 || rating > 5) errors.push("Give an overall rating from 1 to 5 stars.");
      overallRating = rating >= 1 && rating <= 5 ? rating : null;

      const rawRatings =
        body.ratings && typeof body.ratings === "object" ? (body.ratings as Record<string, unknown>) : null;
      if (!rawRatings) {
        errors.push("Rate professionalism, cleanliness, waiting time and facility condition.");
      } else {
        const parsed = {} as HospitalRatings;
        let ratingsOk = true;
        for (const key of DIMENSION_KEYS) {
          const value = Number(rawRatings[key]);
          if (!Number.isInteger(value) || value < 1 || value > 5) {
            ratingsOk = false;
          } else {
            parsed[key] = value;
          }
        }
        if (!ratingsOk) errors.push("Each service rating must be a whole number from 1 to 5.");
        else ratings = parsed;
      }

      if (typeof body.wouldRecommend !== "boolean") {
        errors.push("Tell us if you would recommend this hospital.");
      } else {
        wouldRecommend = body.wouldRecommend;
      }
    }

    if (kind === "infrastructure") {
      if (!user.taxVerified) {
        return NextResponse.json(
          {
            error: "Sign in with your Kwara Tax ID before sending an infrastructure report.",
            code: "TAX_REQUIRED",
          },
          { status: 403, headers: NO_STORE },
        );
      }
      assetName = cleanText(body.assetName, 120);
      if (assetName.length < 3) errors.push("Enter the name of the road, building or facility.");
      const typeKeys = INFRA_TYPES.map((t) => t.value) as readonly string[];
      const typeInput = cleanText(body.assetType, 40);
      if (!typeKeys.includes(typeInput)) {
        errors.push("Choose the type of public asset.");
      } else {
        assetType = typeInput;
        assetKey = normalizeName(assetName);
      }
      const lgaInput = cleanText(body.lga, 40);
      if (!(KWARA_LGAS as readonly string[]).includes(lgaInput)) errors.push("Choose the LGA where you saw the problem.");
      lga = lgaInput || null;
      locationDetail = cleanText(body.locationDetail, 160);
      if (locationDetail.length < 3) errors.push("Add a street, landmark or community so officials can find the asset.");
      const severityInput = cleanText(body.severity, 20);
      if (!SEVERITIES.some((s) => s.value === severityInput)) errors.push("Choose how serious the problem is.");
      else severity = severityInput;
      const observed = cleanText(body.observedDate, 10) || today;
      const dateError = validatePastDate(observed, today);
      if (dateError) errors.push(`Date observed: ${dateError}`);
      visitDate = dateError ? null : observed;
      reporterType = "taxpayer";
    }

    if (Array.isArray(body.evidence) && body.evidence.length > MAX_EVIDENCE_FILES) {
      errors.push(`Attach up to ${MAX_EVIDENCE_FILES} files.`);
    }
    const evidence = prepareEvidence(body.evidence);
    errors.push(...evidence.errors);
    const totalEvidenceBytes = evidence.items.reduce((sum, item) => sum + item.sizeBytes, 0);
    if (totalEvidenceBytes > MAX_EVIDENCE_TOTAL_BYTES) {
      errors.push("Attachments are too large together. Keep the total under 9 MB.");
    }

    if (errors.length > 0 || !kind) {
      return NextResponse.json(
        { error: errors[0] ?? "Check the form and try again.", errors },
        { status: 400, headers: NO_STORE },
      );
    }

    // Prior reports feed duplicate detection; evidence hashes feed reuse detection.
    const priorRows = db
      .prepare(
        `SELECT r.ref, r.kind, r.narrative, r.asset_name, r.created_at, f.slug AS facility_slug
         FROM reports r LEFT JOIN facilities f ON f.id = r.facility_id
         ORDER BY r.created_at DESC LIMIT 250`,
      )
      .all() as Array<{
      ref: string;
      kind: ReportKind;
      narrative: string;
      asset_name: string;
      created_at: string;
      facility_slug: string | null;
    }>;
    const priorReports: AiPriorReport[] = priorRows.map((p) => ({
      ref: p.ref,
      kind: p.kind,
      narrative: p.narrative,
      assetKey: p.kind === "hospital" ? p.facility_slug || p.asset_name : p.asset_name,
      createdAt: p.created_at,
    }));

    const reuseStmt = db.prepare(
      `SELECT r.ref FROM evidence e JOIN reports r ON r.id = e.report_id WHERE e.sha256 = ? LIMIT 1`,
    );
    const evidenceReuseRefs: string[] = [];
    for (const item of evidence.items) {
      const found = reuseStmt.get(item.sha256) as { ref: string } | undefined;
      if (found && !evidenceReuseRefs.includes(found.ref)) evidenceReuseRefs.push(found.ref);
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const ai = analyzeReport({
      kind,
      narrative,
      issueCategory,
      overallRating,
      ratings,
      wouldRecommend,
      severity,
      reporterType,
      assetName,
      lga,
      evidence: evidence.items.map((item) => ({
        kind: item.kind,
        brightness: item.brightness,
        sharpness: item.sharpness,
        bytes: item.sizeBytes,
      })),
      phoneVerified: user.phoneVerified,
      taxVerified: user.taxVerified,
      priorReports,
      evidenceReuseRefs,
      now,
    });

    // Unique public reference
    let ref = makeRef();
    const existsStmt = db.prepare("SELECT 1 AS x FROM reports WHERE ref = ?");
    for (let i = 0; i < 6 && existsStmt.get(ref); i += 1) ref = makeRef();
    const slaDueAt = new Date(now.getTime() + ai.slaHours * 3_600_000).toISOString();

    const insertReport = db.prepare(
      `INSERT INTO reports (
        ref, kind, reporter_id, facility_id, asset_name, asset_type, department, reporter_type, visit_date, lga, location_detail,
        issue_category, overall_rating, ratings_json, would_recommend, severity, narrative, status, priority, priority_score,
        ai_category, ai_summary, ai_confidence, ai_sentiment, ai_urgency, ai_spam_score, ai_flags_json, ai_indicators_json,
        ai_model, ai_duplicate_refs_json, created_at, updated_at, sla_due_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, 'received', ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?
      )`,
    );
    const insertEvidence = db.prepare(
      `INSERT INTO evidence
        (report_id, kind, original_name, mime_type, size_bytes, width, height, quality, brightness, sharpness, d_hash, sha256, data, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertEvent = db.prepare(
      `INSERT INTO report_events (report_id, actor_type, actor_id, event_type, message, is_public, created_at)
       VALUES (?, 'system', NULL, ?, ?, 1, ?)`,
    );

    let reportId = 0;
    const tx = db.transaction(() => {
      const info = insertReport.run(
        ref,
        kind,
        user.id,
        facilityId,
        assetName,
        assetType,
        department,
        reporterType,
        visitDate,
        lga,
        locationDetail,
        issueCategory,
        overallRating,
        ratings ? JSON.stringify(ratings) : null,
        wouldRecommend == null ? null : wouldRecommend ? 1 : 0,
        severity,
        narrative,
        ai.priority,
        ai.priorityScore,
        ai.category,
        ai.summary,
        ai.confidence,
        ai.sentiment,
        ai.urgency,
        ai.spamScore,
        JSON.stringify(ai.flags),
        JSON.stringify(ai.indicators),
        ai.model,
        JSON.stringify(ai.duplicateRefs),
        nowIso,
        nowIso,
        slaDueAt,
      );
      reportId = Number(info.lastInsertRowid);

      for (const item of evidence.items) {
        insertEvidence.run(
          reportId,
          item.kind,
          item.originalName,
          item.mimeType,
          item.sizeBytes,
          item.width,
          item.height,
          item.quality,
          item.brightness,
          item.sharpness,
          item.dHash,
          item.sha256,
          item.data,
          nowIso,
        );
      }

      const receivedMessage =
        kind === "hospital"
          ? `Report received from a ${user.taxVerified ? "Tax ID verified" : "phone-verified"} hospital user.`
          : `Infrastructure report received from a ${user.taxVerified ? "Tax ID verified" : "phone-verified"} citizen.`;
      insertEvent.run(reportId, "received", receivedMessage, nowIso);
      insertEvent.run(
        reportId,
        "ai_triaged",
        `AI triage: ${PRIORITY_LABELS[ai.priority]} priority (score ${ai.priorityScore}). Suggested desk: ${ai.suggestedDepartment}.`,
        nowIso,
      );

      logAudit(db, {
        actorId: user.id,
        action: "report_submitted",
        entityType: "report",
        entityId: ref,
        meta: {
          kind,
          priority: ai.priority,
          score: ai.priorityScore,
          evidenceCount: evidence.items.length,
          flags: ai.flags,
        },
      });
    });
    tx();

    return NextResponse.json(
      {
        ok: true,
        id: reportId,
        ref,
        ai: {
          priority: ai.priority,
          priorityScore: ai.priorityScore,
          categoryLabel: ai.categoryLabel,
          summary: ai.summary,
          indicators: ai.indicators,
          flags: ai.flags,
          confidence: ai.confidence,
          slaHours: ai.slaHours,
          suggestedDepartment: ai.suggestedDepartment,
          duplicateRefs: ai.duplicateRefs,
        },
      },
      { status: 201, headers: NO_STORE },
    );
  } catch (error) {
    console.error("report create failed", error);
    return NextResponse.json(
      { error: "We could not save your report right now. Please try again." },
      { status: 500, headers: NO_STORE },
    );
  }
}
