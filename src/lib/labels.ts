import type { Priority, ReportKind, ReportStatus } from "./types";

export const KWARA_LGAS = [
  "Asa",
  "Baruten",
  "Edu",
  "Ekiti",
  "Ifelodun",
  "Ilorin East",
  "Ilorin South",
  "Ilorin West",
  "Irepodun",
  "Isin",
  "Kaiama",
  "Moro",
  "Offa",
  "Oke-Ero",
  "Oyun",
  "Patigi",
] as const;

export const HOSPITAL_DEPARTMENTS = [
  "Emergency unit",
  "Outpatient clinic",
  "Maternity unit",
  "Diagnostics & radiology",
  "Pharmacy",
  "Ward / admission",
  "Billing & records",
  "Other department",
] as const;

export const REPORTER_TYPES = [
  { value: "patient", label: "Patient" },
  { value: "visitor", label: "Visitor" },
  { value: "caregiver", label: "Caregiver / relative" },
] as const;

export const HOSPITAL_CATEGORY_KEYS = [
  "clinical_care",
  "professionalism",
  "waiting_time",
  "cleanliness",
  "facility_condition",
  "equipment_medicines",
  "billing",
  "safety",
  "other",
] as const;

export const INFRA_CATEGORY_KEYS = [
  "road",
  "drainage",
  "water",
  "power",
  "school",
  "health_facility",
  "public_building",
  "waste",
  "other",
] as const;

export type HospitalCategory = (typeof HOSPITAL_CATEGORY_KEYS)[number];
export type InfraCategory = (typeof INFRA_CATEGORY_KEYS)[number];

export const CATEGORY_LABELS: Record<string, string> = {
  clinical_care: "Quality of care",
  professionalism: "Staff professionalism",
  waiting_time: "Waiting time",
  cleanliness: "Cleanliness & hygiene",
  facility_condition: "Facility condition",
  equipment_medicines: "Equipment & medicines",
  billing: "Billing & payments",
  safety: "Safety concern",
  other: "Other",
  road: "Roads & bridges",
  drainage: "Drainage & flooding",
  water: "Water supply",
  power: "Streetlights & power",
  school: "Schools & classrooms",
  health_facility: "Public health facilities",
  public_building: "Public buildings & markets",
  waste: "Waste management",
};

export const INFRA_TYPES = [
  { value: "road", label: "Road or bridge", category: "road" },
  { value: "drainage", label: "Drain or culvert", category: "drainage" },
  { value: "water", label: "Water point", category: "water" },
  { value: "power", label: "Streetlight or power", category: "power" },
  { value: "school", label: "School", category: "school" },
  { value: "health_facility", label: "Health facility", category: "health_facility" },
  { value: "public_building", label: "Public building or market", category: "public_building" },
  { value: "waste", label: "Waste site or bin", category: "waste" },
  { value: "other", label: "Other public asset", category: "other" },
] as const;

export const SEVERITIES = [
  { value: "minor", label: "Minor", hint: "Cosmetic or low risk" },
  { value: "moderate", label: "Moderate", hint: "Needs repair soon" },
  { value: "major", label: "Major", hint: "Service is badly affected" },
  { value: "emergency", label: "Emergency hazard", hint: "Risk of harm to life or property" },
] as const;

export const STATUS_LABELS: Record<ReportStatus, string> = {
  received: "Received",
  in_review: "In review",
  assigned: "Assigned",
  in_progress: "In progress",
  resolved: "Resolved",
  needs_info: "Needs more info",
  closed: "Closed",
};

export const STATUS_ORDER: ReportStatus[] = [
  "received",
  "in_review",
  "assigned",
  "in_progress",
  "needs_info",
  "resolved",
  "closed",
];

export const PRIORITY_LABELS: Record<Priority, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const OPEN_STATUSES: ReportStatus[] = [
  "received",
  "in_review",
  "assigned",
  "in_progress",
  "needs_info",
];

export const DEPARTMENTS = [
  "Hospital Clinical Governance",
  "Hospital Facilities & Estates",
  "Hospital Environmental Services",
  "Pharmacy & Biomedical Services",
  "Records & Billing",
  "Ministry of Works & Transport",
  "Ministry of Water Resources",
  "Ministry of Energy & Streetlights",
  "State Universal Basic Education Board (SUBEB)",
  "Ministry of Health — Facilities",
  "Ministry of Housing & Urban Development",
  "Ministry of Environment",
  "Office of the Governor — Service Delivery",
] as const;

export function priorityFromScore(score: number): Priority {
  if (score >= 82) return "critical";
  if (score >= 62) return "high";
  if (score >= 45) return "medium";
  return "low";
}

export function slaHoursForPriority(priority: Priority): number {
  switch (priority) {
    case "critical":
      return 4;
    case "high":
      return 24;
    case "medium":
      return 72;
    default:
      return 168;
  }
}

export function departmentForCategory(kind: ReportKind, category: string): string {
  if (kind === "hospital") {
    switch (category) {
      case "clinical_care":
      case "professionalism":
      case "safety":
        return "Hospital Clinical Governance";
      case "cleanliness":
        return "Hospital Environmental Services";
      case "facility_condition":
        return "Hospital Facilities & Estates";
      case "equipment_medicines":
        return "Pharmacy & Biomedical Services";
      case "waiting_time":
      case "billing":
        return "Records & Billing";
      default:
        return "Hospital Clinical Governance";
    }
  }
  switch (category) {
    case "road":
    case "drainage":
      return "Ministry of Works & Transport";
    case "water":
      return "Ministry of Water Resources";
    case "power":
      return "Ministry of Energy & Streetlights";
    case "school":
      return "State Universal Basic Education Board (SUBEB)";
    case "health_facility":
      return "Ministry of Health — Facilities";
    case "public_building":
      return "Ministry of Housing & Urban Development";
    case "waste":
      return "Ministry of Environment";
    default:
      return "Office of the Governor — Service Delivery";
  }
}

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? "Other";
}

export function reporterTypeLabel(value: string | null): string {
  return REPORTER_TYPES.find((r) => r.value === value)?.label ?? "Hospital user";
}

export function severityLabel(value: string | null): string {
  return SEVERITIES.find((s) => s.value === value)?.label ?? "Not stated";
}

export function kindLabel(kind: ReportKind): string {
  return kind === "hospital" ? "Hospital experience" : "Public infrastructure";
}
