import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { DEPARTMENTS, STATUS_LABELS, STATUS_ORDER } from "@/lib/labels";
import { getReportDetail } from "@/lib/queries";
import type { ReportStatus } from "@/lib/types";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

interface ExistingRow {
  id: number;
  ref: string;
  status: ReportStatus;
  assigned_department: string | null;
  official_response: string | null;
  resolution_note: string | null;
  acknowledged_at: string | null;
  resolved_at: string | null;
}

function cleanMessage(value: unknown, max = 1500): string {
  return typeof value === "string" ? value.trim().replace(/\r\n/g, "\n").slice(0, max) : "";
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Report not found." }, { status: 404, headers: NO_STORE });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in as an official." }, { status: 401, headers: NO_STORE });
    }
    if (user.role !== "official") {
      return NextResponse.json({ error: "Only authorised officials can update reports." }, { status: 403, headers: NO_STORE });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Update data could not be read." }, { status: 400, headers: NO_STORE });
    }

    const db = getDb();
    const existing = db.prepare("SELECT * FROM reports WHERE id = ?").get(id) as ExistingRow | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Report not found." }, { status: 404, headers: NO_STORE });
    }

    const status = typeof body.status === "string" ? body.status : "";
    if (!STATUS_ORDER.includes(status as ReportStatus)) {
      return NextResponse.json({ error: "Choose a valid status." }, { status: 400, headers: NO_STORE });
    }
    const newStatus = status as ReportStatus;

    const departmentInput = cleanMessage(body.assignedDepartment, 120);
    const responseInput = cleanMessage(body.officialResponse);
    const resolutionInput = cleanMessage(body.resolutionNote);

    const effectiveDepartment = departmentInput || existing.assigned_department || null;
    const effectiveResponse = responseInput || existing.official_response || null;
    const effectiveResolution = resolutionInput || existing.resolution_note || null;

    if (newStatus === "assigned" || newStatus === "in_progress" || newStatus === "resolved") {
      if (!effectiveDepartment) {
        return NextResponse.json(
          { error: "Choose the desk responsible for this report before updating the status." },
          { status: 400, headers: NO_STORE },
        );
      }
      if (departmentInput && !(DEPARTMENTS as readonly string[]).includes(departmentInput)) {
        return NextResponse.json({ error: "Choose a desk from the list." }, { status: 400, headers: NO_STORE });
      }
    }
    if (newStatus === "needs_info") {
      const enteringNeedsInfo = existing.status !== "needs_info";
      if ((enteringNeedsInfo && responseInput.length < 10) || (!enteringNeedsInfo && responseInput.length > 0 && responseInput.length < 10)) {
        return NextResponse.json(
          { error: "Write a short public message telling the reporter what information you need." },
          { status: 400, headers: NO_STORE },
        );
      }
    }
    if (newStatus === "resolved" && (!effectiveResolution || effectiveResolution.length < 10)) {
      return NextResponse.json(
        { error: "Add a short resolution note before marking this report as resolved." },
        { status: 400, headers: NO_STORE },
      );
    }

    const changed =
      newStatus !== existing.status ||
      (departmentInput.length > 0 && departmentInput !== existing.assigned_department) ||
      (responseInput.length > 0 && responseInput !== existing.official_response) ||
      (resolutionInput.length > 0 && resolutionInput !== existing.resolution_note);
    if (!changed) {
      return NextResponse.json(
        { error: "Choose a new status, desk or add a public update before saving." },
        { status: 400, headers: NO_STORE },
      );
    }

    let message = "";
    switch (newStatus) {
      case "assigned": {
        if (responseInput) {
          message = /^assigned\b/i.test(responseInput)
            ? responseInput
            : `Assigned to ${effectiveDepartment}. ${responseInput}`;
        } else {
          message = `Assigned to ${effectiveDepartment}.`;
        }
        break;
      }
      case "in_progress":
        message = responseInput || "Work has started on this report. The responsible team will post another update when there is progress.";
        break;
      case "needs_info":
        message = responseInput || effectiveResponse || "More information is needed to locate or assess this issue.";
        break;
      case "resolved":
        message =
          newStatus === existing.status && responseInput && !resolutionInput
            ? responseInput
            : resolutionInput || effectiveResolution || "This report has been resolved.";
        break;
      case "closed":
        message = responseInput || "This report has been closed.";
        break;
      case "in_review":
        message = responseInput || "The report is being reviewed by the responsible team.";
        break;
      default:
        message = responseInput || "The report has been returned to the queue for review.";
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const acknowledgedAt =
      existing.acknowledged_at ??
      (["in_review", "assigned", "in_progress", "needs_info", "resolved", "closed"].includes(newStatus)
        ? nowIso
        : null);
    let resolvedAt: string | null;
    if (newStatus === "resolved") resolvedAt = existing.resolved_at ?? nowIso;
    else if (newStatus === "closed") resolvedAt = existing.resolved_at;
    else resolvedAt = null;

    const nextResponseValue = responseInput || existing.official_response || null;
    const nextResolutionValue = resolutionInput || existing.resolution_note || null;
    const eventType = newStatus === existing.status ? "official_update" : newStatus;

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE reports
         SET status = ?, assigned_department = ?, official_response = ?, resolution_note = ?,
             updated_at = ?, acknowledged_at = ?, resolved_at = ?
         WHERE id = ?`,
      ).run(
        newStatus,
        effectiveDepartment,
        nextResponseValue,
        nextResolutionValue,
        nowIso,
        acknowledgedAt,
        resolvedAt,
        id,
      );
      db.prepare(
        `INSERT INTO report_events (report_id, actor_type, actor_id, event_type, message, is_public, created_at)
         VALUES (?, 'official', ?, ?, ?, 1, ?)`,
      ).run(id, user.id, eventType, message, nowIso);
      logAudit(db, {
        actorId: user.id,
        action: "report_updated",
        entityType: "report",
        entityId: existing.ref,
        meta: {
          from: existing.status,
          to: newStatus,
          department: effectiveDepartment,
          eventType,
        },
      });
    });
    tx();

    const updated = getReportDetail(id);
    return NextResponse.json({ ok: true, report: updated }, { headers: NO_STORE });
  } catch (error) {
    console.error("report update failed", error);
    return NextResponse.json(
      { error: "We could not update the report right now. Please try again." },
      { status: 500, headers: NO_STORE },
    );
  }
}
