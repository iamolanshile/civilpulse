export type ReportKind = "hospital" | "infrastructure";
export type Priority = "critical" | "high" | "medium" | "low";
export type ReportStatus =
  | "received"
  | "in_review"
  | "assigned"
  | "in_progress"
  | "resolved"
  | "needs_info"
  | "closed";
export type EvidenceKind = "image" | "video";
export type ImageQuality = "good" | "fair" | "poor";

export interface SafeUser {
  id: number;
  role: "citizen" | "official";
  name: string | null;
  phoneLast4: string | null;
  phoneVerified: boolean;
  taxVerified: boolean;
  taxIdLast4: string | null;
  email: string | null;
  title: string | null;
  trustScore: number;
}

export interface HospitalRatings {
  professionalism: number;
  cleanliness: number;
  waitingTime: number;
  facilityCondition: number;
}

export interface EvidenceUpload {
  kind: EvidenceKind;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  width?: number | null;
  height?: number | null;
  brightness?: number | null;
  sharpness?: number | null;
  dHash?: string | null;
}

export interface EvidenceView {
  id: number;
  kind: EvidenceKind;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  quality: ImageQuality | null;
  brightness: number | null;
  sharpness: number | null;
  dHash: string | null;
  sha256: string | null;
  url: string;
}

export interface AiIndicator {
  label: string;
  tone: "good" | "warn" | "bad" | "neutral";
}

export interface PublicTimelineEvent {
  id: number;
  type: string;
  message: string;
  createdAt: string;
  actor: "system" | "reporter" | "official";
}

export interface TrackedReport {
  ref: string;
  kind: ReportKind;
  status: ReportStatus;
  priority: Priority;
  priorityScore: number;
  categoryLabel: string;
  assetName: string;
  lga: string | null;
  department: string | null;
  submittedAt: string;
  updatedAt: string;
  slaDueAt: string;
  resolvedAt: string | null;
  officialResponse: string | null;
  resolutionNote: string | null;
  timeline: PublicTimelineEvent[];
}

export interface DashboardReport {
  id: number;
  ref: string;
  kind: ReportKind;
  status: ReportStatus;
  priority: Priority;
  priorityScore: number;
  aiCategoryLabel: string;
  selectedCategoryLabel: string;
  assetName: string;
  lga: string | null;
  department: string | null;
  assignedDepartment: string | null;
  overallRating: number | null;
  reporterType: string | null;
  reporterLabel: string;
  reporterVerified: "tax" | "phone";
  trustScore: number;
  evidenceCount: number;
  flags: string[];
  duplicateRefs: string[];
  createdAt: string;
  updatedAt: string;
  slaDueAt: string;
  resolvedAt: string | null;
  narrativeExcerpt: string;
}

export interface ReportDetail {
  id: number;
  ref: string;
  kind: ReportKind;
  status: ReportStatus;
  priority: Priority;
  priorityScore: number;
  facilitySlug: string | null;
  assetName: string;
  assetType: string | null;
  department: string | null;
  reporterType: string | null;
  visitDate: string | null;
  lga: string | null;
  locationDetail: string | null;
  issueCategory: string;
  aiCategory: string;
  aiCategoryLabel: string;
  selectedCategoryLabel: string;
  overallRating: number | null;
  ratings: HospitalRatings | null;
  wouldRecommend: boolean | null;
  severity: string | null;
  narrative: string;
  statusLabel: string;
  aiSummary: string;
  aiConfidence: number;
  aiSentiment: string;
  aiUrgency: number;
  aiSpamScore: number;
  aiFlags: string[];
  aiIndicators: AiIndicator[];
  aiModel: string;
  aiDuplicateRefs: string[];
  assignedDepartment: string | null;
  officialResponse: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  slaDueAt: string;
  evidence: EvidenceView[];
  timeline: PublicTimelineEvent[];
  duplicates: Array<{
    id: number;
    ref: string;
    status: ReportStatus;
    createdAt: string;
  }>;
  reporter: {
    label: string;
    verified: "tax" | "phone";
    phoneLast4: string | null;
    taxIdLast4: string | null;
    trustScore: number;
    phoneVerified: boolean;
    taxVerified: boolean;
    reportsSubmitted: number;
  };
}
