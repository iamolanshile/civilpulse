import type Database from "better-sqlite3";
import { analyzeReport, type AiPriorReport } from "./ai";
import { hashPassword, hashPhone, hashTaxId, sha256Hex } from "./crypto";
import { DEMO_OFFICIAL, DEMO_TAX_RECORDS } from "./demo";
import { normalizeName, round1 } from "./format";
import { PRIORITY_LABELS, reporterTypeLabel } from "./labels";
import type { HospitalRatings, ReportKind, ReportStatus } from "./types";

type DB = Database.Database;

export const HOSPITAL_SLUG = "senator-oluremi-tinubu-hospital";
const HOSPITAL_NAME = "Senator Oluremi Tinubu Hospital";

const HOUR = 3_600_000;
const DAY = 86_400_000;
const h = (n: number) => Math.round(n * HOUR);
const d = (n: number) => Math.round(n * DAY);

interface SeedUser {
  key: string;
  name: string;
  phone: string;
  taxId?: string;
  lga?: string;
  trust: number;
  joinedDaysAgo: number;
}

const SEED_USERS: SeedUser[] = [
  { key: "amina", name: "Amina Yusuf", phone: "08030001234", taxId: "2045187301", lga: "Ilorin West", trust: 82, joinedDaysAgo: 21 },
  { key: "tunde", name: "Tunde Balogun", phone: "08060004567", taxId: "3084729156", lga: "Offa", trust: 68, joinedDaysAgo: 16 },
  { key: "fatima", name: "Fatima Saliu", phone: "09020002211", taxId: "4410298765", lga: "Ilorin East", trust: 74, joinedDaysAgo: 13 },
  { key: "ibrahim", name: "Ibrahim Lawal", phone: "07050003355", trust: 58, joinedDaysAgo: 7 },
  { key: "grace", name: "Grace Adeyemi", phone: "08120009988", trust: 55, joinedDaysAgo: 4 },
];

type Scene = "monitor" | "washroom" | "culvert" | "classroom" | "streetlight";
type Tone = "teal" | "amber" | "slate" | "rose" | "blue";

interface SeedEvidence {
  fileName: string;
  title: string;
  subtitle: string;
  scene: Scene;
  tone: Tone;
}

const TONES: Record<Tone, { a: string; b: string; accent: string }> = {
  teal: { a: "#0c2f2a", b: "#17614f", accent: "#d7f36b" },
  amber: { a: "#2d1c0c", b: "#8a5a21", accent: "#ffe2a6" },
  slate: { a: "#142033", b: "#3c526b", accent: "#b9e6ff" },
  rose: { a: "#37171f", b: "#7d3342", accent: "#ffd2c8" },
  blue: { a: "#0c2340", b: "#1e4e7a", accent: "#c7ebff" },
};

function sceneMarkup(scene: Scene, tone: Tone): string {
  const t = TONES[tone];
  switch (scene) {
    case "monitor":
      return `
        <rect x="250" y="150" width="700" height="370" rx="30" fill="#061412" opacity=".88"/>
        <rect x="282" y="182" width="636" height="306" rx="16" fill="#0f2a2c" stroke="${t.accent}" stroke-opacity=".55" stroke-width="4"/>
        <polyline points="315,335 430,335 470,270 512,392 552,305 602,305 642,335 885,335" fill="none" stroke="${t.accent}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="885" cy="335" r="15" fill="${t.accent}"/>
        <rect x="580" y="520" width="40" height="70" fill="#061412" opacity=".85"/>
        <rect x="490" y="590" width="220" height="20" rx="10" fill="#061412" opacity=".85"/>
        <rect x="250" y="128" width="108" height="30" rx="15" fill="${t.accent}"/>
        <rect x="820" y="128" width="130" height="30" rx="15" fill="#ffffff" opacity=".22"/>`;
    case "washroom":
      return `
        <g opacity=".9">
          <rect x="140" y="110" width="920" height="520" rx="28" fill="#ffffff" opacity=".08"/>
          <g stroke="#ffffff" stroke-opacity=".22" stroke-width="3">
            <path d="M140 240H1060M140 370H1060M140 500H1060M370 110V630M600 110V630M830 110V630"/>
          </g>
          <rect x="680" y="230" width="250" height="380" rx="20" fill="${t.a}" opacity=".7" stroke="${t.accent}" stroke-opacity=".5" stroke-width="5"/>
          <rect x="710" y="265" width="190" height="170" rx="16" fill="${t.accent}" opacity=".2"/>
          <circle cx="700" cy="420" r="15" fill="${t.accent}"/>
          <path d="M230 560c60-38 130-38 190 0s130 38 190 0 110-30 160-2v72H230z" fill="${t.accent}" opacity=".35"/>
          <path d="M250 470c40-24 90-24 130 0" stroke="${t.accent}" stroke-width="12" stroke-linecap="round" fill="none"/>
          <circle cx="320" cy="360" r="48" fill="none" stroke="${t.accent}" stroke-opacity=".5" stroke-width="8" stroke-dasharray="14 16"/>`;
    case "culvert":
      return `
        <path d="M0 640L1200 640L1200 900L0 900Z" fill="#0b1220" opacity=".65"/>
        <path d="M140 640L470 210H730L1060 640Z" fill="#39465a"/>
        <path d="M600 215L640 640" stroke="${t.accent}" stroke-opacity=".6" stroke-width="12" stroke-dasharray="55 45"/>
        <ellipse cx="760" cy="560" rx="180" ry="70" fill="#050a12"/>
        <ellipse cx="760" cy="590" rx="125" ry="38" fill="${t.accent}" opacity=".35"/>
        <path d="M520 600H1010" stroke="${t.accent}" stroke-width="12" stroke-linecap="round" opacity=".8"/>
        <path d="M120 610H470M1010 610H1130" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity=".55"/>
        <g transform="translate(165 420)">
          <rect width="190" height="76" rx="12" fill="${t.accent}"/>
          <text x="95" y="49" font-family="Arial, sans-serif" font-size="28" font-weight="700" text-anchor="middle" fill="#142033">NO PASSAGE</text>
        </g>`;
    case "classroom":
      return `
        <rect x="0" y="0" width="1200" height="900" fill="url(#sky)"/>
        <circle cx="960" cy="140" r="64" fill="${t.accent}" opacity=".45"/>
        <rect x="180" y="360" width="840" height="300" rx="10" fill="#e9e1d2" opacity=".92"/>
        <path d="M150 360L600 230L1050 360Z" fill="#8b5e3c" opacity=".45"/>
        <path d="M565 246L795 310L730 360H565Z" fill="#0b1a2b" opacity=".82"/>
        <g fill="#1d3f5e">
          <rect x="250" y="430" width="120" height="150" rx="6"/>
          <rect x="540" y="430" width="120" height="150" rx="6"/>
          <rect x="830" y="430" width="120" height="150" rx="6"/>
        </g>
        <g stroke="${t.accent}" stroke-width="7" opacity=".7">
          <path d="M220 620L290 360M340 625L420 370M540 630L610 370M720 628L790 372"/>
        </g>`;
    case "streetlight":
    default:
      return `
        <rect x="0" y="470" width="1200" height="230" fill="#070d17" opacity=".6"/>
        <g fill="#0b1320">
          <rect x="180" y="230" width="240" height="320" rx="8"/>
          <rect x="470" y="310" width="180" height="240" rx="8"/>
          <rect x="720" y="260" width="280" height="290" rx="8"/>
        </g>
        <g fill="#ffe9a8" opacity=".75">
          <rect x="230" y="290" width="36" height="42" rx="4"/><rect x="300" y="290" width="36" height="42" rx="4"/>
          <rect x="510" y="350" width="34" height="38" rx="4"/><rect x="780" y="310" width="38" height="42" rx="4"/>
          <rect x="850" y="310" width="38" height="42" rx="4"/>
        </g>
        <rect x="940" y="290" width="12" height="360" fill="#9aa7b8"/>
        <path d="M946 294H838" stroke="#9aa7b8" stroke-width="12" stroke-linecap="round"/>
        <rect x="800" y="288" width="52" height="18" rx="9" fill="${t.accent}"/>
        <circle cx="826" cy="330" r="70" fill="${t.accent}" opacity=".18"/>`;
  }
}

function seedEvidenceSvg(ev: SeedEvidence, ref: string): Buffer {
  const t = TONES[ev.tone];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${t.a}"/><stop offset="1" stop-color="${t.b}"/>
    </linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b3e63"/><stop offset="1" stop-color="#6d99bd"/>
    </linearGradient>
    <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
      <path d="M60 0H0V60" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="2"/>
    </pattern>
  </defs>
  <rect width="1200" height="900" fill="url(#bg)"/>
  <rect width="1200" height="900" fill="url(#grid)"/>
  <circle cx="1080" cy="70" r="260" fill="${t.accent}" opacity=".08"/>
  <circle cx="90" cy="760" r="200" fill="${t.accent}" opacity=".07"/>
  ${sceneMarkup(ev.scene, ev.tone)}
  <rect x="0" y="676" width="1200" height="224" fill="#06110f" opacity=".86"/>
  <rect x="52" y="44" width="258" height="50" rx="25" fill="${t.accent}"/>
  <text x="181" y="77" font-family="Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="2" text-anchor="middle" fill="#0c201b">SAMPLE EVIDENCE</text>
  <text x="1148" y="77" font-family="Arial, sans-serif" font-size="22" font-weight="600" text-anchor="end" fill="#ffffff" opacity=".8">CivicPulse AI · Prototype</text>
  <text x="56" y="754" font-family="Arial, sans-serif" font-size="44" font-weight="700" fill="#ffffff">${ev.title}</text>
  <text x="56" y="802" font-family="Arial, sans-serif" font-size="25" fill="#ffffff" opacity=".78">${ev.subtitle}</text>
  <text x="56" y="850" font-family="Arial, sans-serif" font-size="21" font-weight="600" fill="${t.accent}">Report ${ref} · Illustrative placeholder, not a real photograph</text>
</svg>`;
  return Buffer.from(svg, "utf8");
}

interface SeedEvent {
  type: string;
  message: string;
  ago: number;
  actor: "system" | "official";
}

interface SeedReport {
  ref: string;
  kind: ReportKind;
  reporterKey: string;
  facilitySlug?: string;
  assetName: string;
  assetType?: string;
  department?: string;
  reporterType?: string;
  visitDaysAgo?: number;
  lga?: string;
  locationDetail?: string;
  issueCategory: string;
  overallRating?: number;
  ratings?: HospitalRatings;
  wouldRecommend?: boolean;
  severity?: string;
  narrative: string;
  evidence?: SeedEvidence[];
  createdAtAgo: number;
  status: ReportStatus;
  assignedDepartment?: string;
  officialResponse?: string;
  resolutionNote?: string;
  acknowledgedAgo?: number;
  resolvedAgo?: number;
  events: SeedEvent[];
}

const SEED_REPORTS: SeedReport[] = [
  // ───────────── Hospital: Senator Oluremi Tinubu Hospital ─────────────
  {
    ref: "CP-7K2M9A",
    kind: "hospital",
    reporterKey: "ibrahim",
    facilitySlug: HOSPITAL_SLUG,
    assetName: HOSPITAL_NAME,
    department: "Emergency unit",
    reporterType: "caregiver",
    visitDaysAgo: 0,
    lga: "Ilorin West",
    issueCategory: "clinical_care",
    overallRating: 2,
    ratings: { professionalism: 4, cleanliness: 3, waitingTime: 1, facilityCondition: 2 },
    wouldRecommend: false,
    narrative:
      "My mother was brought to the emergency unit at about 9pm with severe chest pain. We waited almost two hours before a doctor attended to her. The nurses were polite, but only one doctor was on duty and the oxygen monitor in bay 2 was not working. I am grateful she is stable now, but the emergency unit needs more staff at night.",
    evidence: [
      {
        fileName: "emergency-bay-monitor-sample.svg",
        title: "Emergency bay equipment",
        subtitle: "Night shift · sample evidence from a caregiver",
        scene: "monitor",
        tone: "teal",
      },
    ],
    createdAtAgo: h(4),
    status: "in_progress",
    assignedDepartment: "Hospital Clinical Governance",
    officialResponse:
      "Thank you for reporting this. The Chief Medical Director has been notified. Emergency night staffing and the bay 2 oxygen monitor are being checked today. A follow-up call will be made to the reporter.",
    acknowledgedAgo: h(3.7),
    events: [
      { type: "assigned", message: "Assigned to Hospital Clinical Governance for urgent review.", ago: h(3.6), actor: "official" },
      {
        type: "in_progress",
        message:
          "Thank you for reporting this. The Chief Medical Director has been notified. Emergency night staffing and the bay 2 oxygen monitor are being checked today. A follow-up call will be made to the reporter.",
        ago: h(2.2),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-4P8XQ2",
    kind: "hospital",
    reporterKey: "amina",
    facilitySlug: HOSPITAL_SLUG,
    assetName: HOSPITAL_NAME,
    department: "Outpatient clinic",
    reporterType: "patient",
    visitDaysAgo: 1,
    lga: "Ilorin West",
    issueCategory: "equipment_medicines",
    overallRating: 3,
    ratings: { professionalism: 5, cleanliness: 4, waitingTime: 1, facilityCondition: 3 },
    wouldRecommend: true,
    narrative:
      "I spent four hours at the outpatient clinic today. The doctor was respectful and examined me well, but the pharmacy said my prescription was out of stock and asked me to buy outside. The queue moved slowly because only two records staff were attending to patients. The waiting area was clean.",
    createdAtAgo: h(26),
    status: "assigned",
    assignedDepartment: "Pharmacy & Biomedical Services",
    officialResponse:
      "The pharmacy stock position for the outpatient clinic is being reviewed. The Head of Pharmacy will confirm availability by tomorrow.",
    acknowledgedAgo: h(24),
    events: [
      { type: "acknowledged", message: "Report acknowledged by the Service Delivery desk.", ago: h(24), actor: "official" },
      {
        type: "assigned",
        message:
          "The pharmacy stock position for the outpatient clinic is being reviewed. The Head of Pharmacy will confirm availability by tomorrow.",
        ago: h(20),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-9D3N6V",
    kind: "hospital",
    reporterKey: "grace",
    facilitySlug: HOSPITAL_SLUG,
    assetName: HOSPITAL_NAME,
    department: "Maternity unit",
    reporterType: "caregiver",
    visitDaysAgo: 2,
    lga: "Ilorin West",
    issueCategory: "clinical_care",
    overallRating: 5,
    ratings: { professionalism: 5, cleanliness: 5, waitingTime: 3, facilityCondition: 4 },
    wouldRecommend: true,
    narrative:
      "My sister delivered at the maternity unit on Wednesday. The midwives were calm, kind and professional. The ward was clean and the delivery room had what was needed. We waited about 40 minutes at records before we were attended to. Please keep the night shift team.",
    createdAtAgo: d(2),
    status: "resolved",
    assignedDepartment: "Hospital Clinical Governance",
    officialResponse: "Thank you for the kind feedback. It has been shared with the maternity team.",
    resolutionNote:
      "Feedback shared with the maternity unit and records office. Two more records staff were assigned to the morning queue.",
    acknowledgedAgo: d(1.8),
    resolvedAgo: d(0.9),
    events: [
      { type: "acknowledged", message: "Received by Hospital Clinical Governance.", ago: d(1.8), actor: "official" },
      {
        type: "resolved",
        message:
          "Feedback shared with the maternity unit and records office. Two more records staff were assigned to the morning queue.",
        ago: d(0.9),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-2R5T8W",
    kind: "hospital",
    reporterKey: "tunde",
    facilitySlug: HOSPITAL_SLUG,
    assetName: HOSPITAL_NAME,
    department: "Diagnostics & radiology",
    reporterType: "patient",
    visitDaysAgo: 3,
    lga: "Ilorin West",
    issueCategory: "equipment_medicines",
    overallRating: 2,
    ratings: { professionalism: 3, cleanliness: 4, waitingTime: 1, facilityCondition: 1 },
    wouldRecommend: false,
    narrative:
      "I paid for an MRI scan at the diagnostics unit on Monday morning, but after waiting for over an hour I was told the machine was down. A staff member said it had not worked since Friday and that no engineer had come. I was not given a new date, and the money has not been refunded. The reception staff were polite, but the silence is frustrating.",
    evidence: [
      {
        fileName: "radiology-downtime-sample.svg",
        title: "Radiology equipment status",
        subtitle: "Diagnostics unit · sample evidence from a patient",
        scene: "monitor",
        tone: "slate",
      },
    ],
    createdAtAgo: d(3),
    status: "in_review",
    assignedDepartment: "Pharmacy & Biomedical Services",
    officialResponse:
      "The radiology unit has been asked for the machine downtime log and the patient's refund status. We will update this report after the review.",
    acknowledgedAgo: d(2.8),
    events: [
      { type: "acknowledged", message: "Report acknowledged and sent to the radiology unit.", ago: d(2.8), actor: "official" },
      {
        type: "in_review",
        message:
          "The radiology unit has been asked for the machine downtime log and the patient's refund status. We will update this report after the review.",
        ago: d(1.2),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-6B1C4E",
    kind: "hospital",
    reporterKey: "fatima",
    facilitySlug: HOSPITAL_SLUG,
    assetName: HOSPITAL_NAME,
    department: "Billing & records",
    reporterType: "patient",
    visitDaysAgo: 0,
    lga: "Ilorin East",
    issueCategory: "billing",
    overallRating: 3,
    ratings: { professionalism: 4, cleanliness: 3, waitingTime: 2, facilityCondition: 3 },
    wouldRecommend: true,
    narrative:
      "I came for an antenatal check-up. The doctor and nurses were polite and the examination was thorough. Billing took almost one hour because only one cashier was attending to patients, and the card machine was not working. I had to pay cash. The clinic itself was reasonably clean.",
    createdAtAgo: h(14),
    status: "received",
    events: [],
  },
  {
    ref: "CP-8F3J7L",
    kind: "hospital",
    reporterKey: "ibrahim",
    facilitySlug: HOSPITAL_SLUG,
    assetName: HOSPITAL_NAME,
    department: "Ward / admission",
    reporterType: "visitor",
    visitDaysAgo: 0,
    lga: "Ilorin West",
    issueCategory: "facility_condition",
    overallRating: 4,
    ratings: { professionalism: 5, cleanliness: 4, waitingTime: 4, facilityCondition: 2 },
    wouldRecommend: true,
    narrative:
      "I visited my uncle in the male ward this evening. The nurses were respectful and the ward was clean. The only problem is that the lift has been out of service since Monday, so elderly visitors had to climb three floors. Please repair the lift.",
    createdAtAgo: h(7),
    status: "received",
    events: [],
  },
  {
    ref: "CP-5M2A9S",
    kind: "hospital",
    reporterKey: "grace",
    facilitySlug: HOSPITAL_SLUG,
    assetName: HOSPITAL_NAME,
    department: "Outpatient clinic",
    reporterType: "visitor",
    visitDaysAgo: 0,
    lga: "Ilorin West",
    issueCategory: "cleanliness",
    overallRating: 2,
    ratings: { professionalism: 3, cleanliness: 1, waitingTime: 3, facilityCondition: 2 },
    wouldRecommend: false,
    narrative:
      "The public toilet near the outpatient waiting area has no running water and the floor is wet and dirty. Patients are using it anyway because there is no alternative. Two cleaners said the water pump has been faulty for days. This is a hygiene risk for everyone.",
    evidence: [
      {
        fileName: "outpatient-washroom-sample.svg",
        title: "Outpatient washroom",
        subtitle: "Wet floor and dry tap · sample evidence from a visitor",
        scene: "washroom",
        tone: "rose",
      },
    ],
    createdAtAgo: h(9),
    status: "in_progress",
    assignedDepartment: "Hospital Environmental Services",
    officialResponse:
      "Environmental services has been alerted. The water pump is being repaired and the toilet is closed for cleaning this afternoon.",
    acknowledgedAgo: h(7.5),
    events: [
      { type: "assigned", message: "Assigned to Hospital Environmental Services.", ago: h(7.2), actor: "official" },
      {
        type: "in_progress",
        message:
          "Environmental services has been alerted. The water pump is being repaired and the toilet is closed for cleaning this afternoon.",
        ago: h(4.5),
        actor: "official",
      },
    ],
  },

  // ───────────── Infrastructure ─────────────
  {
    ref: "CP-6T4H8P",
    kind: "infrastructure",
    reporterKey: "tunde",
    assetName: "Asa Dam Road culvert",
    assetType: "drainage",
    department: "Asa Dam Road, near Challenge junction",
    visitDaysAgo: 1,
    lga: "Ilorin West",
    locationDetail: "Asa Dam Road, near Challenge junction, Ilorin",
    issueCategory: "drainage",
    severity: "emergency",
    narrative:
      "The drainage culvert along Asa Dam Road has broken and flood water is washing sand onto the road. Cars are swerving to avoid the deep hole at night, and there is no warning sign. Please barricade the road and fix the culvert before someone is injured.",
    evidence: [
      {
        fileName: "asa-dam-culvert-sample.svg",
        title: "Asa Dam Road culvert",
        subtitle: "Scoured road edge after rainfall · sample evidence",
        scene: "culvert",
        tone: "slate",
      },
    ],
    createdAtAgo: h(9),
    status: "in_progress",
    assignedDepartment: "Ministry of Works & Transport",
    officialResponse:
      "A works team has been dispatched to barricade the failed section and assess the culvert. Motorists should use alternative routes.",
    acknowledgedAgo: h(7),
    events: [
      { type: "acknowledged", message: "Received by the Ministry of Works & Transport duty desk.", ago: h(7), actor: "official" },
      { type: "assigned", message: "Assigned to the Ilorin West road maintenance team.", ago: h(6), actor: "official" },
      {
        type: "in_progress",
        message:
          "A works team has been dispatched to barricade the failed section and assess the culvert. Motorists should use alternative routes.",
        ago: h(4),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-3Q7V1N",
    kind: "infrastructure",
    reporterKey: "amina",
    assetName: "Asa Dam Road culvert",
    assetType: "drainage",
    department: "Asa Dam Road, near Challenge junction",
    visitDaysAgo: 0,
    lga: "Ilorin West",
    locationDetail: "Asa Dam Road, near Challenge junction, Ilorin",
    issueCategory: "drainage",
    severity: "emergency",
    narrative:
      "A section of the culvert along Asa Dam Road has collapsed after the rain. The hole is wide enough to swallow a car tyre. Motorists are swerving into oncoming traffic at night and there are no warning signs. This is an emergency and someone will be injured if it is not barricaded today.",
    evidence: [
      {
        fileName: "asa-dam-culvert-edge-sample.svg",
        title: "Road edge near culvert",
        subtitle: "Deep erosion hole beside traffic lane · sample evidence",
        scene: "culvert",
        tone: "amber",
      },
    ],
    createdAtAgo: h(2),
    status: "received",
    events: [],
  },
  {
    ref: "CP-1X9R5B",
    kind: "infrastructure",
    reporterKey: "fatima",
    assetName: "Community Primary School, Offa",
    assetType: "school",
    department: "Primary education",
    visitDaysAgo: 1,
    lga: "Offa",
    locationDetail: "Offa LGA (sample school)",
    issueCategory: "school",
    severity: "major",
    narrative:
      "Three classrooms at the community primary school in Offa lost their roof during the last rainstorm. Pupils are now learning in two shifts in the remaining classrooms. No one has visited for inspection since the incident was reported to the school authority. Please treat this as urgent before the next rain.",
    evidence: [
      {
        fileName: "offa-classroom-roof-sample.svg",
        title: "Primary school classroom block",
        subtitle: "Roof section open after rainstorm · sample evidence",
        scene: "classroom",
        tone: "blue",
      },
    ],
    createdAtAgo: h(30),
    status: "in_progress",
    assignedDepartment: "State Universal Basic Education Board (SUBEB)",
    officialResponse:
      "SUBEB has sent a team for assessment. Temporary tarpaulins will be installed this week while procurement for the roof is fast-tracked.",
    acknowledgedAgo: h(26),
    events: [
      { type: "acknowledged", message: "Received by SUBEB for assessment.", ago: h(26), actor: "official" },
      { type: "assigned", message: "Assigned to the SUBEB Offa zonal team.", ago: h(22), actor: "official" },
      {
        type: "in_progress",
        message:
          "SUBEB has sent a team for assessment. Temporary tarpaulins will be installed this week while procurement for the roof is fast-tracked.",
        ago: h(9),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-8N2K7M",
    kind: "infrastructure",
    reporterKey: "ibrahim",
    assetName: "Fate Road streetlights",
    assetType: "power",
    department: "Fate Road",
    visitDaysAgo: 1,
    lga: "Ilorin South",
    locationDetail: "Fate Road, Ilorin",
    issueCategory: "power",
    severity: "major",
    narrative:
      "Streetlights along Fate Road have been off for almost two weeks. The whole stretch is dark at night and traders are closing early because of fear of robbers. Residents said they reported it to the local office but nobody came.",
    createdAtAgo: d(1),
    status: "assigned",
    assignedDepartment: "Ministry of Energy & Streetlights",
    officialResponse:
      "The streetlight unit has been notified and an engineer is scheduled to inspect the line.",
    acknowledgedAgo: h(18),
    events: [
      { type: "acknowledged", message: "Report acknowledged by the Ministry of Energy & Streetlights.", ago: h(18), actor: "official" },
      {
        type: "assigned",
        message: "The streetlight unit has been notified and an engineer is scheduled to inspect the line.",
        ago: h(15),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-4V6D3J",
    kind: "infrastructure",
    reporterKey: "grace",
    assetName: "Oke-Oyi community borehole",
    assetType: "water",
    department: "Oke-Oyi",
    visitDaysAgo: 4,
    lga: "Ilorin East",
    locationDetail: "Oke-Oyi community, Ilorin East",
    issueCategory: "water",
    severity: "moderate",
    narrative:
      "The community borehole at Oke-Oyi is pumping brown water with a strong smell. Residents have stopped using it for drinking and children are fetching water from a stream. The pump was repaired last month but the problem has returned.",
    createdAtAgo: d(4.2),
    status: "resolved",
    assignedDepartment: "Ministry of Water Resources",
    officialResponse: "The water quality team has visited the site and work is ongoing.",
    resolutionNote:
      "The borehole was flushed and a new filter was installed. Water quality was tested and confirmed safe on 16 December.",
    acknowledgedAgo: d(4),
    resolvedAgo: d(1.1),
    events: [
      { type: "acknowledged", message: "Report acknowledged by the Ministry of Water Resources.", ago: d(4), actor: "official" },
      { type: "assigned", message: "Assigned to the Oke-Oyi water quality team.", ago: d(3.6), actor: "official" },
      {
        type: "resolved",
        message:
          "The borehole was flushed and a new filter was installed. Water quality was tested and confirmed safe on 16 December.",
        ago: d(1.1),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-7C2W9F",
    kind: "infrastructure",
    reporterKey: "ibrahim",
    assetName: "Kaiama township road",
    assetType: "road",
    department: "Kaiama township",
    visitDaysAgo: 0,
    lga: "Kaiama",
    locationDetail: "Kaiama LGA (location not yet confirmed)",
    issueCategory: "road",
    severity: "moderate",
    narrative: "The road is bad.",
    createdAtAgo: h(6),
    status: "needs_info",
    assignedDepartment: "Ministry of Works & Transport",
    officialResponse:
      "Please share the exact street, a nearby landmark, and a photo if possible so our engineers can locate the failed section.",
    acknowledgedAgo: h(5.5),
    events: [
      {
        type: "needs_info",
        message:
          "Please share the exact street, a nearby landmark, and a photo if possible so our engineers can locate the failed section.",
        ago: h(5),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-3L8S6Q",
    kind: "infrastructure",
    reporterKey: "amina",
    assetName: "Oja-Oba market waste point",
    assetType: "waste",
    department: "Oja-Oba market",
    visitDaysAgo: 0,
    lga: "Ilorin West",
    locationDetail: "Oja-Oba market, Ilorin",
    issueCategory: "waste",
    severity: "moderate",
    narrative:
      "Refuse has not been collected at the Oja-Oba market waste point for ten days. The heap is blocking part of the road and the smell is very bad. Traders say the contractor stopped coming last week.",
    createdAtAgo: h(14),
    status: "assigned",
    assignedDepartment: "Ministry of Environment",
    officialResponse:
      "The waste management team has been contacted and a collection truck is scheduled for the market.",
    acknowledgedAgo: h(12),
    events: [
      { type: "acknowledged", message: "Report acknowledged by the Ministry of Environment.", ago: h(12), actor: "official" },
      {
        type: "assigned",
        message:
          "The waste management team has been contacted and a collection truck is scheduled for the market.",
        ago: h(10),
        actor: "official",
      },
    ],
  },
  {
    ref: "CP-9G5A2Z",
    kind: "infrastructure",
    reporterKey: "tunde",
    assetName: "Post Office area streetlights, Offa",
    assetType: "power",
    department: "Offa township",
    visitDaysAgo: 3,
    lga: "Offa",
    locationDetail: "Near the Post Office, Offa",
    issueCategory: "power",
    severity: "moderate",
    narrative:
      "Two streetlights near the Post Office in Offa stopped working last week. I reported them on Friday and the council sent a technician on Monday. They are working again now. Thank you.",
    createdAtAgo: d(3),
    status: "resolved",
    assignedDepartment: "Ministry of Energy & Streetlights",
    officialResponse: "Thank you for confirming the repair.",
    resolutionNote: "Both fittings were replaced on 16 December and the line was tested.",
    acknowledgedAgo: d(2.8),
    resolvedAgo: d(1),
    events: [
      { type: "assigned", message: "Assigned to the Offa streetlight technician.", ago: d(2.7), actor: "official" },
      { type: "resolved", message: "Both fittings were replaced on 16 December and the line was tested.", ago: d(1), actor: "official" },
    ],
  },
];

function lagosDateDaysAgo(nowMs: number, days: number): string {
  return new Date(nowMs - days * DAY).toISOString().slice(0, 10);
}

export function seedDatabase(db: DB): void {
  const existing = db.prepare("SELECT value FROM app_meta WHERE key = 'seeded_at'").get() as
    | { value: string }
    | undefined;
  if (existing) return;

  const run = db.transaction(() => {
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    // Official account
    db.prepare(
      `INSERT INTO users (role, name, email, password_hash, title, trust_score, created_at)
       VALUES ('official', ?, ?, ?, ?, 100, ?)`,
    ).run(
      DEMO_OFFICIAL.name,
      DEMO_OFFICIAL.email,
      hashPassword(DEMO_OFFICIAL.password),
      DEMO_OFFICIAL.title,
      new Date(now - 45 * DAY).toISOString(),
    );

    // Citizen accounts
    const userIds = new Map<string, number>();
    const userMeta = new Map<string, SeedUser>();
    const insertCitizen = db.prepare(
      `INSERT INTO users (role, name, phone_hash, phone_last4, phone_verified_at, tax_id_hash, tax_id_last4, tax_verified_at, tax_verified_method, trust_score, created_at)
       VALUES ('citizen', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const u of SEED_USERS) {
      const record = DEMO_TAX_RECORDS.find((r) => r.taxId === u.taxId);
      const taxVerifiedAt = record ? new Date(now - (u.taxId === "4410298765" ? 5 : 9) * DAY).toISOString() : null;
      const info = insertCitizen.run(
        u.name,
        hashPhone(u.phone),
        u.phone.slice(-4),
        new Date(now - u.joinedDaysAgo * DAY).toISOString(),
        u.taxId ? hashTaxId(u.taxId) : null,
        u.taxId ? u.taxId.slice(-4) : null,
        taxVerifiedAt,
        record ? "demo_registry" : null,
        u.trust,
        new Date(now - (u.joinedDaysAgo + 2) * DAY).toISOString(),
      );
      userIds.set(u.key, Number(info.lastInsertRowid));
      userMeta.set(u.key, u);
    }

    // Featured hospital
    const facInfo = db
      .prepare(
        `INSERT INTO facilities (slug, kind, name, short_name, category, lga, address, description, meta_json, is_featured, created_at)
         VALUES (?, 'hospital', ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      )
      .run(
        HOSPITAL_SLUG,
        HOSPITAL_NAME,
        "Remi Tinubu Hospital",
        "Specialist hospital · 114 beds",
        "Ilorin West",
        "Former Civil Service Clinic site, Government Reserved Area (GRA), Ilorin",
        "A 114-bed specialist hospital built by the Kwara State Government and commissioned on 12 December 2026. It has MRI and CT scanners, mammography and digital X-ray equipment.",
        JSON.stringify({
          beds: 114,
          commissioned: "2026-12-12",
          services: ["MRI", "CT scanner", "Mammography", "Digital X-ray", "Specialist clinics"],
        }),
        new Date(now - 6 * DAY).toISOString(),
      );
    const hospitalId = Number(facInfo.lastInsertRowid);

    // Prepare statements
    const insertReport = db.prepare(
      `INSERT INTO reports (
        ref, kind, reporter_id, facility_id, asset_name, asset_type, department, reporter_type, visit_date, lga, location_detail,
        issue_category, overall_rating, ratings_json, would_recommend, severity, narrative, status, priority, priority_score,
        ai_category, ai_summary, ai_confidence, ai_sentiment, ai_urgency, ai_spam_score, ai_flags_json, ai_indicators_json,
        ai_model, ai_duplicate_refs_json, assigned_department, official_response, resolution_note,
        created_at, updated_at, acknowledged_at, resolved_at, sla_due_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?
      )`,
    );
    const insertEvent = db.prepare(
      `INSERT INTO report_events (report_id, actor_type, actor_id, event_type, message, is_public, created_at)
       VALUES (?, ?, NULL, ?, ?, 1, ?)`,
    );
    const insertEvidence = db.prepare(
      `INSERT INTO evidence (report_id, kind, original_name, mime_type, size_bytes, width, height, quality, brightness, sharpness, d_hash, sha256, data, created_at)
       VALUES (?, 'image', ?, 'image/svg+xml', ?, 1200, 900, 'good', 128, 60, NULL, ?, ?, ?)`,
    );

    // Sort oldest → newest so duplicate detection sees earlier reports only.
    const ordered = [...SEED_REPORTS].sort((a, b) => b.createdAtAgo - a.createdAtAgo);
    const prior: AiPriorReport[] = [];

    for (const r of ordered) {
      const createdAt = new Date(now - r.createdAtAgo).toISOString();
      const reporter = userMeta.get(r.reporterKey);
      if (!reporter) throw new Error(`Unknown seed reporter ${r.reporterKey}`);
      const reporterId = userIds.get(r.reporterKey);
      if (!reporterId) throw new Error(`Missing user id for ${r.reporterKey}`);
      const taxVerified = Boolean(reporter.taxId);
      const assetKey = r.kind === "hospital" ? r.facilitySlug ?? r.assetName : r.assetName;
      const evidenceInputs = (r.evidence ?? []).map(() => ({
        kind: "image" as const,
        brightness: 128,
        sharpness: 60,
        bytes: 24000,
      }));

      const ai = analyzeReport({
        kind: r.kind,
        narrative: r.narrative,
        issueCategory: r.issueCategory,
        overallRating: r.overallRating ?? null,
        ratings: r.ratings ?? null,
        wouldRecommend: r.wouldRecommend ?? null,
        severity: r.severity ?? null,
        reporterType: r.reporterType ?? null,
        assetName: r.assetName,
        lga: r.lga ?? null,
        evidence: evidenceInputs,
        phoneVerified: true,
        taxVerified,
        priorReports: prior,
        now: new Date(now - r.createdAtAgo),
      });

      const slaDue = new Date(now - r.createdAtAgo + ai.slaHours * HOUR).toISOString();
      const acknowledgedAt = r.acknowledgedAgo ? new Date(now - r.acknowledgedAgo).toISOString() : null;
      const resolvedAt = r.resolvedAgo ? new Date(now - r.resolvedAgo).toISOString() : null;
      const updatedAt =
        r.events.length > 0
          ? new Date(now - Math.min(...r.events.map((e) => e.ago))).toISOString()
          : createdAt;

      const info = insertReport.run(
        r.ref,
        r.kind,
        reporterId,
        r.kind === "hospital" ? hospitalId : null,
        r.assetName,
        r.assetType ?? null,
        r.department ?? null,
        r.reporterType ?? null,
        r.visitDaysAgo != null ? lagosDateDaysAgo(now, r.visitDaysAgo) : null,
        r.lga ?? null,
        r.locationDetail ?? null,
        r.issueCategory,
        r.overallRating ?? null,
        r.ratings ? JSON.stringify(r.ratings) : null,
        r.wouldRecommend == null ? null : r.wouldRecommend ? 1 : 0,
        r.severity ?? null,
        r.narrative,
        r.status,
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
        r.assignedDepartment ?? null,
        r.officialResponse ?? null,
        r.resolutionNote ?? null,
        createdAt,
        updatedAt,
        acknowledgedAt,
        resolvedAt,
        slaDue,
      );
      const reportId = Number(info.lastInsertRowid);

      // Evidence
      for (const ev of r.evidence ?? []) {
        const data = seedEvidenceSvg(ev, r.ref);
        insertEvidence.run(reportId, ev.fileName, data.length, sha256Hex(data), data, createdAt);
      }

      // Automatic public timeline entries
      const receivedMessage =
        r.kind === "hospital"
          ? `Report received from a ${taxVerified ? "Tax ID verified" : "phone-verified"} hospital user.`
          : `Infrastructure report received from a ${taxVerified ? "Tax ID verified citizen" : "phone-verified citizen"}.`;
      insertEvent.run(reportId, "system", "received", receivedMessage, createdAt);
      insertEvent.run(
        reportId,
        "system",
        "ai_triaged",
        `AI triage: ${PRIORITY_LABELS[ai.priority]} priority (score ${ai.priorityScore}). Suggested desk: ${ai.suggestedDepartment}.`,
        new Date(now - r.createdAtAgo + 90_000).toISOString(),
      );

      // Official events
      for (const ev of r.events) {
        insertEvent.run(reportId, ev.actor, ev.type, ev.message, new Date(now - ev.ago).toISOString());
      }

      prior.push({
        ref: r.ref,
        kind: r.kind,
        narrative: r.narrative,
        assetKey,
        createdAt,
      });
    }

    // Audit sample
    db.prepare(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta_json, created_at)
       VALUES (NULL, 'demo_seed', 'system', 'sample-data', ?, ?)`,
    ).run(
      JSON.stringify({
        reports: SEED_REPORTS.length,
        users: SEED_USERS.length + 1,
        avgHospitalRating: round1(
          SEED_REPORTS.filter((r) => r.kind === "hospital" && r.overallRating).reduce(
            (sum, r) => sum + (r.overallRating ?? 0),
            0,
          ) / SEED_REPORTS.filter((r) => r.kind === "hospital" && r.overallRating).length,
        ),
      }),
      nowIso,
    );

    db.prepare("INSERT INTO app_meta (key, value) VALUES ('seeded_at', ?)").run(nowIso);
    db.prepare("INSERT INTO app_meta (key, value) VALUES ('demo_mode', 'true')").run();
  });

  run();
}

export function reporterDisplaySeed(key: string): string {
  return reporterTypeLabel(key);
}
