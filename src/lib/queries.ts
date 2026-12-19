import { getDb } from "./db";
import {
  categoryLabel,
  kindLabel,
  reporterTypeLabel,
  STATUS_LABELS,
} from "./labels";
import { round1 } from "./format";
import type {
  AiIndicator,
  DashboardReport,
  EvidenceView,
  HospitalRatings,
  Priority,
  PublicTimelineEvent,
  ReportDetail,
  ReportKind,
  ReportStatus,
  TrackedReport,
} from "./types";

type Row = Record<string, unknown>;

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string" || value.length === 0) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function num(value: unknown): number {
  return typeof value === "number" ? value : Number(value ?? 0);
}

function publicEvents(reportId: number): PublicTimelineEvent[] {
  const rows = getDb()
    .prepare(
      `SELECT id, event_type, message, created_at, actor_type
       FROM report_events WHERE report_id = ? AND is_public = 1
       ORDER BY created_at ASC, id ASC`,
    )
    .all(reportId) as Row[];
  return rows.map((r) => ({
    id: num(r.id),
    type: str(r.event_type),
    message: str(r.message),
    createdAt: str(r.created_at),
    actor: (str(r.actor_type) as PublicTimelineEvent["actor"]) || "system",
  }));
}

export interface PublicSnapshot {
  total: number;
  hospital: number;
  infrastructure: number;
  resolved: number;
  active: number;
  inProgress: number;
  lgas: number;
  avgHospitalRating: number | null;
}

export function getPublicSnapshot(): PublicSnapshot {
  const db = getDb();
  const totals = db
    .prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN kind = 'hospital' THEN 1 ELSE 0 END) AS hospital,
         SUM(CASE WHEN kind = 'infrastructure' THEN 1 ELSE 0 END) AS infrastructure,
         SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved,
         SUM(CASE WHEN status IN ('assigned','in_progress') THEN 1 ELSE 0 END) AS in_progress,
         AVG(CASE WHEN kind = 'hospital' THEN overall_rating END) AS avg_rating
       FROM reports`,
    )
    .get() as Row;
  const lgaRow = db
    .prepare("SELECT COUNT(DISTINCT lga) AS c FROM reports WHERE lga IS NOT NULL AND lga <> ''")
    .get() as Row;
  const total = num(totals.total);
  const resolved = num(totals.resolved);
  const avg = totals.avg_rating == null ? null : round1(num(totals.avg_rating));
  return {
    total,
    hospital: num(totals.hospital),
    infrastructure: num(totals.infrastructure),
    resolved,
    active: Math.max(0, total - resolved),
    inProgress: num(totals.in_progress),
    lgas: num(lgaRow.c),
    avgHospitalRating: avg,
  };
}

export interface HospitalPulse {
  reportCount: number;
  avgOverall: number | null;
  dimensions: {
    professionalism: number | null;
    cleanliness: number | null;
    waitingTime: number | null;
    facilityCondition: number | null;
  };
  resolved: number;
  open: number;
  recommendPct: number | null;
}

export function getHospitalPulse(slug: string): HospitalPulse {
  const rows = getDb()
    .prepare(
      `SELECT r.overall_rating, r.ratings_json, r.would_recommend, r.status
       FROM reports r JOIN facilities f ON f.id = r.facility_id
       WHERE f.slug = ? AND r.kind = 'hospital'`,
    )
    .all(slug) as Row[];
  const avg = (values: number[]) =>
    values.length > 0 ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null;

  const overall: number[] = [];
  const professionalism: number[] = [];
  const cleanliness: number[] = [];
  const waitingTime: number[] = [];
  const facilityCondition: number[] = [];
  let resolved = 0;
  let open = 0;
  const recommends: number[] = [];

  for (const row of rows) {
    if (row.overall_rating != null) overall.push(num(row.overall_rating));
    const ratings = parseJson<Partial<HospitalRatings>>(row.ratings_json, {});
    if (ratings.professionalism) professionalism.push(Number(ratings.professionalism));
    if (ratings.cleanliness) cleanliness.push(Number(ratings.cleanliness));
    if (ratings.waitingTime) waitingTime.push(Number(ratings.waitingTime));
    if (ratings.facilityCondition) facilityCondition.push(Number(ratings.facilityCondition));
    if (row.would_recommend != null) recommends.push(Number(row.would_recommend) ? 1 : 0);
    if (row.status === "resolved" || row.status === "closed") resolved += 1;
    else open += 1;
  }

  return {
    reportCount: rows.length,
    avgOverall: avg(overall),
    dimensions: {
      professionalism: avg(professionalism),
      cleanliness: avg(cleanliness),
      waitingTime: avg(waitingTime),
      facilityCondition: avg(facilityCondition),
    },
    resolved,
    open,
    recommendPct:
      recommends.length > 0
        ? Math.round((recommends.reduce((a, b) => a + b, 0) / recommends.length) * 100)
        : null,
  };
}

interface JoinedReportRow extends Row {
  id: number;
  ref: string;
  kind: ReportKind;
  status: ReportStatus;
  priority: Priority;
  priority_score: number;
  asset_name: string;
  lga: string | null;
  issue_category: string;
  ai_category: string;
  overall_rating: number | null;
  reporter_type: string | null;
  narrative: string;
  ai_flags_json: string;
  ai_duplicate_refs_json: string;
  assigned_department: string | null;
  created_at: string;
  updated_at: string;
  sla_due_at: string;
  resolved_at: string | null;
  facility_name: string | null;
  reporter_name: string | null;
  phone_last4: string | null;
  phone_verified_at: string | null;
  tax_verified_at: string | null;
  trust_score: number | null;
}

function reporterLabel(row: JoinedReportRow): { label: string; verified: "tax" | "phone" } {
  const tax = Boolean(row.tax_verified_at);
  if (tax) return { label: row.reporter_name || "Verified taxpayer", verified: "tax" };
  return { label: "Verified hospital user", verified: "phone" };
}

export function listDashboardReports(): DashboardReport[] {
  const rows = getDb()
    .prepare(
      `SELECT r.*, f.name AS facility_name, u.name AS reporter_name, u.phone_last4,
              u.phone_verified_at, u.tax_verified_at, u.trust_score,
              (SELECT COUNT(*) FROM evidence e WHERE e.report_id = r.id) AS evidence_count
       FROM reports r
       JOIN users u ON u.id = r.reporter_id
       LEFT JOIN facilities f ON f.id = r.facility_id
       ORDER BY r.priority_score DESC, r.created_at DESC`,
    )
    .all() as JoinedReportRow[];

  return rows.map((row) => {
    const reporter = reporterLabel(row);
    const flags = parseJson<string[]>(row.ai_flags_json, []);
    return {
      id: Number(row.id),
      ref: String(row.ref),
      kind: row.kind,
      status: row.status,
      priority: row.priority,
      priorityScore: Number(row.priority_score),
      aiCategoryLabel: categoryLabel(String(row.ai_category)),
      selectedCategoryLabel: categoryLabel(String(row.issue_category)),
      assetName: String(row.asset_name),
      lga: row.lga,
      department: row.department ?? null,
      assignedDepartment: row.assigned_department,
      overallRating: row.overall_rating == null ? null : Number(row.overall_rating),
      reporterType: row.reporter_type,
      reporterLabel: reporter.label,
      reporterVerified: reporter.verified,
      trustScore: Number(row.trust_score ?? 50),
      evidenceCount: num(row.evidence_count),
      flags,
      duplicateRefs: parseJson<string[]>(row.ai_duplicate_refs_json, []),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      slaDueAt: String(row.sla_due_at),
      resolvedAt: row.resolved_at,
      narrativeExcerpt: String(row.narrative).slice(0, 180),
    } as DashboardReport;
  });
}

export function getReportDetail(id: number): ReportDetail | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT r.*, f.name AS facility_name, f.slug AS facility_slug, u.name AS reporter_name,
              u.phone_last4, u.phone_verified_at, u.tax_verified_at, u.tax_id_last4,
              u.trust_score, u.tax_verified_method
       FROM reports r
       JOIN users u ON u.id = r.reporter_id
       LEFT JOIN facilities f ON f.id = r.facility_id
       WHERE r.id = ?`,
    )
    .get(id) as JoinedReportRow | undefined;
  if (!row) return null;

  const evidenceRows = db
    .prepare(
      `SELECT id, kind, original_name, mime_type, size_bytes, width, height, quality,
              brightness, sharpness, d_hash, sha256
       FROM evidence WHERE report_id = ? ORDER BY id ASC`,
    )
    .all(id) as Row[];
  const evidence: EvidenceView[] = evidenceRows.map((e) => ({
    id: num(e.id),
    kind: str(e.kind) === "video" ? "video" : "image",
    originalName: str(e.original_name),
    mimeType: str(e.mime_type),
    sizeBytes: num(e.size_bytes),
    width: e.width == null ? null : num(e.width),
    height: e.height == null ? null : num(e.height),
    quality: (e.quality as EvidenceView["quality"]) ?? null,
    brightness: e.brightness == null ? null : num(e.brightness),
    sharpness: e.sharpness == null ? null : num(e.sharpness),
    dHash: (e.d_hash as string | null) ?? null,
    sha256: (e.sha256 as string | null) ?? null,
    url: `/api/evidence/${num(e.id)}`,
  }));

  const duplicateRefs = parseJson<string[]>(row.ai_duplicate_refs_json, []);
  const duplicates = duplicateRefs
    .map((ref) => {
      const d = db
        .prepare("SELECT id, ref, status, created_at FROM reports WHERE ref = ?")
        .get(ref) as Row | undefined;
      return d
        ? {
            id: num(d.id),
            ref: str(d.ref),
            status: str(d.status) as ReportStatus,
            createdAt: str(d.created_at),
          }
        : null;
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);

  const submittedRow = db
    .prepare("SELECT COUNT(*) AS c FROM reports WHERE reporter_id = ?")
    .get(row.reporter_id) as Row;
  const reporter = reporterLabel(row);

  return {
    id: Number(row.id),
    ref: String(row.ref),
    kind: row.kind,
    status: row.status,
    priority: row.priority,
    priorityScore: Number(row.priority_score),
    facilitySlug: (row.facility_slug as string | null) ?? null,
    assetName: String(row.asset_name),
    assetType: (row.asset_type as string | null) ?? null,
    department: (row.department as string | null) ?? null,
    reporterType: row.reporter_type,
    visitDate: (row.visit_date as string | null) ?? null,
    lga: row.lga,
    locationDetail: (row.location_detail as string | null) ?? null,
    issueCategory: String(row.issue_category),
    aiCategory: String(row.ai_category),
    aiCategoryLabel: categoryLabel(String(row.ai_category)),
    selectedCategoryLabel: categoryLabel(String(row.issue_category)),
    overallRating: row.overall_rating == null ? null : Number(row.overall_rating),
    ratings: parseJson<HospitalRatings | null>(row.ratings_json, null),
    wouldRecommend: row.would_recommend == null ? null : Boolean(Number(row.would_recommend)),
    severity: (row.severity as string | null) ?? null,
    narrative: String(row.narrative),
    statusLabel: STATUS_LABELS[row.status],
    aiSummary: String(row.ai_summary),
    aiConfidence: Number(row.ai_confidence),
    aiSentiment: String(row.ai_sentiment),
    aiUrgency: Number(row.ai_urgency),
    aiSpamScore: Number(row.ai_spam_score),
    aiFlags: parseJson<string[]>(row.ai_flags_json, []),
    aiIndicators: parseJson<AiIndicator[]>(row.ai_indicators_json, []),
    aiModel: String(row.ai_model),
    aiDuplicateRefs: duplicateRefs,
    assignedDepartment: row.assigned_department,
    officialResponse: (row.official_response as string | null) ?? null,
    resolutionNote: (row.resolution_note as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    acknowledgedAt: (row.acknowledged_at as string | null) ?? null,
    resolvedAt: row.resolved_at,
    slaDueAt: String(row.sla_due_at),
    evidence,
    timeline: publicEvents(id),
    duplicates,
    reporter: {
      label: reporter.label,
      verified: reporter.verified,
      phoneLast4: row.phone_last4 ?? null,
      taxIdLast4: (row.tax_id_last4 as string | null) ?? null,
      trustScore: Number(row.trust_score ?? 50),
      phoneVerified: Boolean(row.phone_verified_at),
      taxVerified: Boolean(row.tax_verified_at),
      reportsSubmitted: num(submittedRow.c),
    },
  };
}

export function getTrackedReport(refInput: string): TrackedReport | null {
  const ref = String(refInput ?? "").trim().toUpperCase();
  if (!/^CP-[A-Z0-9]{6}$/.test(ref)) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT r.id, r.ref, r.kind, r.status, r.priority, r.priority_score, r.ai_category,
              r.asset_name, r.lga, r.assigned_department, r.created_at, r.updated_at,
              r.sla_due_at, r.resolved_at, r.official_response, r.resolution_note
       FROM reports r WHERE r.ref = ?`,
    )
    .get(ref) as Row | undefined;
  if (!row) return null;
  return {
    ref: str(row.ref),
    kind: str(row.kind) as ReportKind,
    status: str(row.status) as ReportStatus,
    priority: str(row.priority) as Priority,
    priorityScore: num(row.priority_score),
    categoryLabel: categoryLabel(str(row.ai_category)),
    assetName: str(row.asset_name),
    lga: (row.lga as string | null) ?? null,
    department: (row.assigned_department as string | null) ?? null,
    submittedAt: str(row.created_at),
    updatedAt: str(row.updated_at),
    slaDueAt: str(row.sla_due_at),
    resolvedAt: (row.resolved_at as string | null) ?? null,
    officialResponse: (row.official_response as string | null) ?? null,
    resolutionNote: (row.resolution_note as string | null) ?? null,
    timeline: publicEvents(num(row.id)),
  };
}

export interface ResolvedHighlight {
  ref: string;
  kind: ReportKind;
  assetName: string;
  categoryLabel: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

export function getRecentResolved(limit = 3): ResolvedHighlight[] {
  const rows = getDb()
    .prepare(
      `SELECT ref, kind, asset_name, ai_category, resolved_at, resolution_note
       FROM reports WHERE status = 'resolved'
       ORDER BY COALESCE(resolved_at, updated_at) DESC LIMIT ?`,
    )
    .all(limit) as Row[];
  return rows.map((r) => ({
    ref: str(r.ref),
    kind: str(r.kind) as ReportKind,
    assetName: str(r.asset_name),
    categoryLabel: categoryLabel(str(r.ai_category)),
    resolvedAt: (r.resolved_at as string | null) ?? null,
    resolutionNote: (r.resolution_note as string | null) ?? null,
  }));
}

export function getHospitalSummaryLabel(report: { kind: ReportKind; reporterType: string | null }): string {
  return report.kind === "hospital" ? reporterTypeLabel(report.reporterType) : "Taxpayer";
}

export function reportKindLabel(kind: ReportKind): string {
  return kindLabel(kind);
}
