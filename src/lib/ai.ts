import type {
  AiIndicator,
  EvidenceKind,
  HospitalRatings,
  ImageQuality,
  Priority,
  ReportKind,
} from "./types";
import {
  categoryLabel,
  departmentForCategory,
  HOSPITAL_CATEGORY_KEYS,
  INFRA_CATEGORY_KEYS,
  priorityFromScore,
  severityLabel,
  slaHoursForPriority,
} from "./labels";

/**
 * CivicPulse Triage Engine v1 — deterministic, explainable and fully local.
 * It needs no API key, so the hackathon demo works offline.
 * The production blueprint adds an optional LLM + vision model in front of the same rules.
 */

export interface AiPriorReport {
  ref: string;
  kind: ReportKind;
  narrative: string;
  assetKey: string;
  createdAt: string;
}

export interface AiEvidenceInput {
  kind: EvidenceKind;
  brightness?: number | null;
  sharpness?: number | null;
  bytes: number;
}

export interface AiInput {
  kind: ReportKind;
  narrative: string;
  issueCategory: string;
  overallRating?: number | null;
  ratings?: HospitalRatings | null;
  wouldRecommend?: boolean | null;
  severity?: string | null;
  reporterType?: string | null;
  assetName: string;
  lga?: string | null;
  evidence: AiEvidenceInput[];
  phoneVerified?: boolean;
  taxVerified?: boolean;
  priorReports?: AiPriorReport[];
  evidenceReuseRefs?: string[];
  now?: Date;
}

export interface AiOutput {
  category: string;
  categoryLabel: string;
  summary: string;
  priority: Priority;
  priorityScore: number;
  confidence: number;
  sentiment: string;
  sentimentScore: number;
  urgency: number;
  spamScore: number;
  flags: string[];
  indicators: AiIndicator[];
  model: string;
  suggestedDepartment: string;
  slaHours: number;
  duplicateRefs: string[];
  duplicateMatch: number;
}

const HOSPITAL_TERMS: Record<string, string[]> = {
  clinical_care: [
    "doctor", "doctors", "nurse", "nurses", "midwife", "midwives", "treatment",
    "diagnosis", "diagnosed", "care", "delivery", "surgery", "operation", "attended",
    "attending", "examination", "test", "tests", "scan", "result", "results",
    "prescription", "patient", "baby", "newborn", "stabilise", "stabilized", "stabilised",
  ],
  professionalism: [
    "rude", "rudely", "attitude", "disrespect", "disrespectful", "shout", "shouted",
    "shouting", "ignore", "ignored", "ignoring", "neglect", "neglected", "dismissed",
    "unprofessional", "polite", "respectful", "kind", "friendly", "harassed", "bribe",
    "bribed", "extort", "extortion", "confidentiality", "privacy", "courteous", "calm",
    "caring", "attentive",
  ],
  waiting_time: [
    "wait", "waited", "waiting", "delay", "delayed", "queue", "queues", "slow", "slowly",
    "hours", "hour", "minutes", "long", "rushed", "turn", "fast", "quick", "prompt",
  ],
  cleanliness: [
    "dirty", "clean", "cleanliness", "toilet", "toilets", "restroom", "restrooms", "smell",
    "smells", "odour", "odor", "waste", "sanitation", "hygiene", "hygienic", "blood",
    "stain", "stains", "bedsheet", "bedsheets", "dust", "dusty", "filthy", "neat",
  ],
  facility_condition: [
    "broken", "leak", "leaking", "leakage", "roof", "window", "windows", "door", "doors",
    "aircondition", "airconditioner", "generator", "water", "bed", "beds", "lift",
    "elevator", "damage", "damaged", "faulty", "dilapidated", "wall", "walls", "floor",
    "ceiling", "building", "maintenance", "renovation",
  ],
  equipment_medicines: [
    "drug", "drugs", "medicine", "medicines", "medication", "pharmacy", "equipment",
    "machine", "machines", "scanner", "mri", "ct", "xray", "oxygen", "needle", "syringe",
    "reagent", "stock", "unavailable", "consumables", "gloves", "ventilator", "monitor",
    "dialysis", "incubator",
  ],
  billing: [
    "bill", "billing", "payment", "payments", "receipt", "receipts", "charge", "charges",
    "paid", "pay", "cash", "fee", "fees", "cost", "expensive", "insurance", "nhia",
    "refund", "account", "card",
  ],
  safety: [
    "unsafe", "danger", "dangerous", "fall", "fell", "accident", "exposure", "infection",
    "infected", "hazard", "electrical", "shock", "fire", "handwashing", "sanitizer",
  ],
};

const INFRA_TERMS: Record<string, string[]> = {
  road: [
    "road", "roads", "pothole", "potholes", "asphalt", "bridge", "highway", "street",
    "tar", "erosion", "motorists", "tyre", "cars",
  ],
  drainage: [
    "drain", "drains", "drainage", "gutter", "gutters", "culvert", "flood", "flooding",
    "flooded", "sewage", "blocked", "blockage", "channel", "erosion",
  ],
  water: [
    "water", "borehole", "boreholes", "pipe", "pipes", "pipeline", "tap", "taps", "pump",
    "well", "waterworks", "supply", "pumping",
  ],
  power: [
    "streetlight", "streetlights", "light", "lights", "transformer", "power", "cable",
    "cables", "electricity", "pole", "poles", "solar", "darkness", "dark", "lamp", "lamps",
    "generator",
  ],
  school: [
    "school", "schools", "classroom", "classrooms", "desk", "desks", "pupils", "students",
    "teacher", "teachers", "chalkboard", "furniture", "learning",
  ],
  health_facility: [
    "hospital", "clinic", "health", "centre", "center", "maternity", "ward", "dispensary",
    "phc", "beds",
  ],
  public_building: [
    "town", "market", "stall", "stalls", "office", "court", "station", "community",
    "palace", "hall", "building", "toilets",
  ],
  waste: [
    "refuse", "waste", "dump", "dumping", "litter", "bin", "bins", "garbage", "sewage",
    "dirty", "filthy", "smell",
  ],
};

const URGENT_TERMS: Array<[string, number]> = [
  ["unconscious", 3],
  ["not breathing", 3],
  ["no oxygen", 3],
  ["no doctor", 3],
  ["seizure", 3],
  ["convulsion", 3],
  ["died", 3],
  ["dying", 3],
  ["exposed wire", 3],
  ["exposed cable", 3],
  ["live wire", 3],
  ["open manhole", 3],
  ["sinkhole", 3],
  ["washed away", 3],
  ["about to collapse", 3],
  ["fire", 3],
  ["sparking", 3],
  ["outbreak", 3],
  ["emergency", 2],
  ["bleeding", 2],
  ["severe pain", 2],
  ["chest pain", 2],
  ["no nurse", 2],
  ["negligence", 2],
  ["collapsed", 2],
  ["collapse", 2],
  ["maternal", 2],
  ["not attended", 2],
  ["shock", 2],
  ["fell", 1],
  ["fall", 1],
  ["newborn", 1],
  ["baby", 1],
  ["pregnant", 1],
  ["labour", 1],
  ["swerving", 1],
  ["danger", 1],
  ["dangerous", 1],
  ["unsafe", 1],
  ["hazard", 1],
  ["flood", 1],
  ["flooding", 1],
  ["flooded", 1],
  ["no warning sign", 1],
  ["no light", 1],
  ["for two weeks", 1],
  ["for three days", 1],
  ["since last week", 1],
  ["abandoned", 1],
  ["waited", 1],
  ["two hours", 1],
  ["three hours", 1],
  ["four hours", 1],
  ["five hours", 1],
  ["six hours", 1],
  ["since morning", 1],
  ["for days", 1],
];

const POSITIVE_TERMS = [
  "good", "great", "kind", "polite", "respectful", "professional", "clean", "neat",
  "helpful", "excellent", "impressive", "grateful", "thank", "thanks", "calm", "caring",
  "attentive", "fast", "quick", "stable", "satisfied", "commend", "wonderful", "friendly",
  "courteous", "prompt", "working", "restored", "repaired", "well",
];

const NEGATIVE_TERMS = [
  "bad", "poor", "rude", "dirty", "filthy", "slow", "slowly", "delayed", "delay",
  "waited", "ignored", "neglected", "broken", "faulty", "damaged", "unavailable",
  "failed", "fail", "terrible", "horrible", "worst", "unsafe", "dangerous", "flood",
  "flooded", "collapsed", "extort", "extorted", "bribe", "disappointed", "frustrated",
  "suffering", "abandoned", "expired", "overcharged", "harassed", "not working",
  "not attended", "out of stock", "no doctor", "no water", "no light", "down",
];

const SPAM_TERMS = [
  "whatsapp", "telegram", "promo", "promotion", "discount", "loan", "crypto",
  "bitcoin", "betting", "click", "subscribe", "follow", "giveaway", "winner",
  "account number", "urgent transfer",
];

const THREAT_TERMS = ["kill you", "burn down", "shoot", "bomb", "beat you"];

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "have", "has", "was", "were",
  "are", "but", "not", "they", "them", "their", "there", "here", "into", "about",
  "after", "before", "when", "what", "which", "who", "will", "would", "could", "should",
  "been", "being", "very", "too", "also", "just", "still", "only", "over", "under",
  "near", "some", "any", "our", "your", "his", "her", "its", "she", "him", "how",
  "why", "all", "one", "two", "three", "four", "five", "six", "day", "days",
]);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function cleanText(text: string): string {
  return String(text ?? "").toLowerCase().replace(/\s+/g, " ").trim();
}

function tokenize(text: string): string[] {
  return cleanText(text).match(/[a-z0-9]+/g) ?? [];
}

function countTerms(text: string, tokens: string[], terms: string[]): number {
  const tokenSet = new Set(tokens);
  let count = 0;
  for (const term of terms) {
    if (term.includes(" ")) {
      if (text.includes(term)) count += 1;
    } else if (tokenSet.has(term)) {
      count += 1;
    }
  }
  return count;
}

function countOccurrences(text: string, terms: string[]): number {
  let total = 0;
  for (const term of terms) {
    if (term.includes(" ")) {
      if (text.includes(term)) total += 1;
    } else {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const matches = text.match(new RegExp(`\\b${escaped}\\b`, "g"));
      total += matches ? matches.length : 0;
    }
  }
  return total;
}

export function assessImageQuality(
  brightness: number | null | undefined,
  sharpness: number | null | undefined,
): ImageQuality | null {
  if (typeof brightness !== "number" || typeof sharpness !== "number") return null;
  if (brightness < 25 || brightness > 235 || sharpness < 18) return "poor";
  if (brightness < 45 || brightness > 225 || sharpness < 35) return "fair";
  return "good";
}

function classifyCategory(
  kind: ReportKind,
  text: string,
  tokens: string[],
  selected: string,
): { category: string; rawTop: number; topScore: number; selectedRaw: number } {
  const terms = kind === "hospital" ? HOSPITAL_TERMS : INFRA_TERMS;
  const valid = kind === "hospital" ? HOSPITAL_CATEGORY_KEYS : INFRA_CATEGORY_KEYS;
  const raw: Array<{ category: string; score: number }> = [];
  for (const category of valid) {
    if (category === "other") continue;
    raw.push({ category, score: countTerms(text, tokens, terms[category] ?? []) });
  }
  raw.sort((a, b) => b.score - a.score);
  const top = raw[0] ?? { category: "other", score: 0 };
  const selectedRaw = raw.find((r) => r.category === selected)?.score ?? 0;
  const selectedValid = (valid as readonly string[]).includes(selected) && selected !== "other";

  let category: string;
  if (selectedValid) {
    category = top.score >= 2 && top.score >= selectedRaw + 2 ? top.category : selected;
  } else {
    category = top.score > 0 ? top.category : "other";
  }
  return { category, rawTop: top.score, topScore: raw[1]?.score ?? 0, selectedRaw };
}

function detectDuplicates(input: AiInput): { refs: string[]; best: number } {
  const text = cleanText(input.narrative);
  const assetKey = cleanText(input.assetName);
  const wordsA = new Set(tokenize(text).filter((w) => w.length > 2 && !STOPWORDS.has(w)));
  const nowMs = (input.now ?? new Date()).getTime();
  let best = 0;
  const scored: Array<{ ref: string; sim: number }> = [];
  // Very short accounts are too weak to match reliably and are flagged as low detail instead.
  if (wordsA.size < 6) return { refs: [], best: 0 };

  for (const prior of input.priorReports ?? []) {
    if (prior.kind !== input.kind) continue;
    const age = nowMs - new Date(prior.createdAt).getTime();
    if (Number.isNaN(age) || age > 30 * 24 * 60 * 60 * 1000 || age < -60_000) continue;
    const wordsB = new Set(tokenize(prior.narrative).filter((w) => w.length > 2 && !STOPWORDS.has(w)));
    if (wordsB.size < 6) continue;
    let intersection = 0;
    for (const word of wordsA) if (wordsB.has(word)) intersection += 1;
    if (intersection < 4) continue;
    const union = wordsA.size + wordsB.size - intersection;
    const smaller = Math.min(wordsA.size, wordsB.size);
    const jaccard = union > 0 ? intersection / union : 0;
    const containment = smaller > 0 ? intersection / smaller : 0;
    let sim = 0.55 * jaccard + 0.45 * containment;
    if (assetKey && prior.assetKey && cleanText(prior.assetKey) === assetKey) sim += 0.15;
    sim = clamp(sim, 0, 1);
    if (sim >= 0.45) scored.push({ ref: prior.ref, sim });
  }
  scored.sort((a, b) => b.sim - a.sim);
  best = scored[0]?.sim ?? 0;
  return { refs: scored.slice(0, 2).map((s) => s.ref), best };
}

export function analyzeReport(input: AiInput): AiOutput {
  const text = cleanText(input.narrative);
  const tokens = tokenize(text);
  const categoryInfo = classifyCategory(input.kind, text, tokens, input.issueCategory);
  const category = categoryInfo.category;
  const catLabel = categoryLabel(category);
  const selectedLabel = categoryLabel(input.issueCategory);

  // Sentiment
  const pos = countOccurrences(text, POSITIVE_TERMS);
  const neg = countOccurrences(text, NEGATIVE_TERMS);
  const rawSent = (pos - neg) / Math.sqrt(pos + neg + 1);
  const sentimentScore = Math.round(clamp(rawSent, -1, 1) * 100) / 100;
  let sentiment = "neutral";
  if (sentimentScore <= -0.3) sentiment = "negative";
  else if (sentimentScore >= 0.3) sentiment = "positive";
  else if (pos > 0 && neg > 0) sentiment = "mixed";

  // Urgency level 0–5
  let urgencySum = 0;
  for (const [term, weight] of URGENT_TERMS) {
    if (term.includes(" ")) {
      if (text.includes(term)) urgencySum += weight;
    } else if (tokens.includes(term)) {
      urgencySum += weight;
    }
  }
  const urgency = clamp(Math.round(urgencySum), 0, 5);

  // Spam / manipulation signals
  const flags: string[] = [];
  let spamSum = 0;
  const hasPhone = /(?:\+?234|0)[789][01]\d{8}/.test(text.replace(/[\s-]/g, ""));
  const hasUrl = /(https?:\/\/|www\.|\.com|\.ng|\.xyz|t\.me)/.test(text);
  const spamHits = countTerms(text, tokens, SPAM_TERMS);
  if (hasPhone) {
    spamSum += 0.45;
    flags.push("contact_info_shared");
  }
  if (hasUrl) spamSum += 0.3;
  if (spamHits >= 2) spamSum += 0.45;
  else if (spamHits === 1) spamSum += 0.15;
  const letters = text.replace(/[^a-z]/g, "");
  const upperRatio = text.length > 0 ? (input.narrative.replace(/[^A-Za-z]/g, "").match(/[A-Z]/g)?.length ?? 0) / Math.max(1, letters.length) : 0;
  if (upperRatio > 0.6 && input.narrative.length > 40) spamSum += 0.2;
  if (/(.)\1{6,}/.test(text)) spamSum += 0.15;
  const threat = THREAT_TERMS.some((term) => text.includes(term));
  if (threat) {
    spamSum += 0.3;
    flags.push("threat_language");
  }
  const spamScore = Math.round(clamp(spamSum, 0, 1) * 100) / 100;
  if (spamScore >= 0.5) flags.unshift("spam_risk");

  // Detail check
  const lowDetail = tokens.filter((w) => w.length > 2).length < 9 || input.narrative.trim().length < 55;
  if (lowDetail) flags.push("low_detail");

  // Evidence quality
  let goodImages = 0;
  let poorImages = 0;
  let fairImages = 0;
  let videos = 0;
  for (const ev of input.evidence) {
    if (ev.kind === "video") {
      videos += 1;
      continue;
    }
    const q = assessImageQuality(ev.brightness, ev.sharpness);
    if (q === "good") goodImages += 1;
    else if (q === "poor") poorImages += 1;
    else if (q === "fair") fairImages += 1;
  }
  const evidenceCount = input.evidence.length;

  // Duplicates and reused evidence
  const duplicates = detectDuplicates(input);
  const reusedRefs = input.evidenceReuseRefs ?? [];
  if (duplicates.refs.length > 0) flags.push("possible_duplicate");
  if (reusedRefs.length > 0) flags.push("reused_evidence");

  // Priority scoring
  let score = input.kind === "hospital" ? 36 : 34;
  const reasons: string[] = [];

  if (input.kind === "hospital") {
    const overall = input.overallRating ?? 3;
    const ratingBoost: Record<number, number> = { 1: 22, 2: 14, 3: 4, 4: -8, 5: -14 };
    score += ratingBoost[overall] ?? 0;
    const r = input.ratings;
    if (r) {
      if (r.professionalism <= 2) score += 7;
      if (r.cleanliness <= 2) score += 6;
      if (r.waitingTime <= 2) score += 6;
      if (r.facilityCondition <= 2) score += 6;
    }
    if (category === "safety") score += 10;
    if (category === "equipment_medicines" && overall <= 3) score += 4;
    if (category === "professionalism" && overall <= 3) score += 3;
  } else {
    const sev = input.severity ?? "moderate";
    if (sev === "emergency") score += 20;
    else if (sev === "major") score += 10;
    else if (sev === "moderate") score += 2;
    if (category === "safety") score += 8;
    if (["school", "health_facility", "public_building"].includes(category)) score += 6;
  }

  score += Math.min(25, urgencySum * 5);
  if (urgency > 0) reasons.push("urgent language");

  if (evidenceCount > 0) score += goodImages > 0 || videos > 0 ? 4 : 2;
  if (input.phoneVerified) score += 3;
  if (input.taxVerified) score += 5;

  if (sentimentScore <= -0.3) score += 4;
  if (sentimentScore >= 0.35) score -= 4;

  if (lowDetail) score -= 8;
  else if (input.narrative.trim().length > 170) score += 2;

  if (duplicates.refs.length > 0) score -= 12;
  if (reusedRefs.length > 0) score -= 12;
  if (spamScore >= 0.5) score -= 28;

  // Safety floor: a true emergency should never be buried by other penalties.
  if (input.kind === "infrastructure" && input.severity === "emergency" && spamScore < 0.5) {
    score = Math.max(score, 83);
  }
  if (input.kind === "infrastructure" && input.severity === "major" && spamScore < 0.5) {
    score = Math.max(score, 64);
  }
  if (input.kind === "hospital" && urgency >= 4 && spamScore < 0.5) {
    score = Math.max(score, 84);
  }

  const priorityScore = clamp(Math.round(score), 5, 98);
  const priority = priorityFromScore(priorityScore);
  const slaHours = slaHoursForPriority(priority);
  const suggestedDepartment = departmentForCategory(input.kind, category);

  // Confidence
  const catEvidence = Math.min(1, Math.max(categoryInfo.rawTop, categoryInfo.selectedRaw) / 5);
  let confidence = 0.58 + catEvidence * 0.2 + (evidenceCount > 0 ? 0.05 : 0) + (input.narrative.trim().length > 140 ? 0.05 : 0);
  if (spamScore >= 0.5) confidence -= 0.12;
  confidence = Math.round(clamp(confidence, 0.55, 0.95) * 100) / 100;

  // Indicators for officials
  const indicators: AiIndicator[] = [];
  if (input.phoneVerified) indicators.push({ label: "Phone verified", tone: "good" });
  if (input.taxVerified) indicators.push({ label: "Tax ID verified", tone: "good" });
  if (goodImages > 0) indicators.push({ label: `Image check passed (${goodImages})`, tone: "good" });
  if (fairImages > 0) indicators.push({ label: "Image quality is fair", tone: "warn" });
  if (poorImages > 0) indicators.push({ label: "Image may be dark or blurry", tone: "warn" });
  if (videos > 0) indicators.push({ label: `Video attached (${videos})`, tone: "good" });
  if (evidenceCount === 0) indicators.push({ label: "No evidence attached", tone: "neutral" });
  if (urgency >= 2) indicators.push({ label: "Urgent language detected", tone: "warn" });
  if (duplicates.refs.length > 0) {
    indicators.push({
      label: `Possible duplicate of ${duplicates.refs[0]} (${Math.round(duplicates.best * 100)}% text match)`,
      tone: "warn",
    });
  }
  if (reusedRefs.length > 0) {
    indicators.push({ label: `Evidence also appears on ${reusedRefs[0]}`, tone: "bad" });
  }
  if (lowDetail) indicators.push({ label: "Low detail — follow-up may be needed", tone: "warn" });
  if (spamScore >= 0.5) indicators.push({ label: "Spam or manipulation pattern", tone: "bad" });
  if (flags.includes("threat_language")) indicators.push({ label: "Threatening language — review before publishing", tone: "bad" });
  if (category !== input.issueCategory) {
    indicators.push({ label: `AI re-categorised as “${catLabel}”`, tone: "neutral" });
  }

  // Short human-readable summary
  let summary = "";
  if (input.kind === "hospital") {
    const r = input.ratings;
    const lowDims: Array<{ label: string; value: number }> = [];
    if (r) {
      if (r.professionalism <= 3) lowDims.push({ label: "staff professionalism", value: r.professionalism });
      if (r.cleanliness <= 3) lowDims.push({ label: "cleanliness", value: r.cleanliness });
      if (r.waitingTime <= 3) lowDims.push({ label: "waiting time", value: r.waitingTime });
      if (r.facilityCondition <= 3) lowDims.push({ label: "facility condition", value: r.facilityCondition });
    }
    lowDims.sort((a, b) => a.value - b.value);
    const lowest = lowDims.slice(0, 2).map((d) => `${d.label} (${d.value}/5)`).join(" and ");
    summary = `${input.reporterType ? input.reporterType[0].toUpperCase() + input.reporterType.slice(1) : "Hospital user"} report at ${input.assetName} about ${catLabel.toLowerCase()}. Overall rating: ${input.overallRating ?? "not given"}/5.`;
    if (lowest) summary += ` Weakest scores: ${lowest}.`;
    summary += evidenceCount > 0 ? ` ${evidenceCount} evidence file${evidenceCount > 1 ? "s" : ""} attached.` : " No evidence attached.";
    if (lowDetail) summary += " The account is brief and may need follow-up.";
    if (duplicates.refs.length > 0) summary += ` Similar to ${duplicates.refs[0]} (${Math.round(duplicates.best * 100)}% text match).`;
  } else {
    summary = `${catLabel} report at ${input.assetName}${input.lga ? ` in ${input.lga} LGA` : ""}. Severity marked ${severityLabel(input.severity ?? null).toLowerCase()}.`;
    summary += input.taxVerified ? " Reporter has a verified Kwara Tax ID." : " Reporter is not Tax ID verified.";
    summary += evidenceCount > 0 ? ` ${evidenceCount} evidence file${evidenceCount > 1 ? "s" : ""} attached.` : " No evidence attached.";
    if (lowDetail) summary += " The account is brief and may need follow-up.";
    if (duplicates.refs.length > 0) summary += ` Similar to ${duplicates.refs[0]} (${Math.round(duplicates.best * 100)}% text match).`;
  }
  if (spamScore >= 0.5) summary += " Warning: possible spam or manipulation signals.";

  return {
    category,
    categoryLabel: catLabel,
    summary,
    priority,
    priorityScore,
    confidence,
    sentiment,
    sentimentScore,
    urgency,
    spamScore,
    flags,
    indicators,
    model: "civicpulse-triage-v1 (local)",
    suggestedDepartment,
    slaHours,
    duplicateRefs: duplicates.refs,
    duplicateMatch: Math.round(duplicates.best * 100) / 100,
  };
}

/**
 * Shared visual helper: returns a short label for an AI score.
 */
export function priorityReason(score: number): string {
  if (score >= 82) return "Needs immediate attention";
  if (score >= 62) return "Should be handled today";
  if (score >= 45) return "Handle within three days";
  return "Routine follow-up";
}
