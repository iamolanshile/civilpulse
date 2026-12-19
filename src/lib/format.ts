export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function normalizePhone(input: string): string | null {
  let digits = String(input ?? "").replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length === 13) {
    digits = `0${digits.slice(3)}`;
  } else if (digits.length === 10) {
    digits = `0${digits}`;
  }
  return /^0[789][01]\d{8}$/.test(digits) ? digits : null;
}

export function normalizeTaxId(input: string): string | null {
  const digits = String(input ?? "").replace(/\D/g, "");
  return /^\d{10}$/.test(digits) ? digits : null;
}

export function normalizeName(input: string): string {
  return String(input ?? "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function makeRef(): string {
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = "";
  for (const byte of bytes) out += REF_ALPHABET[byte % REF_ALPHABET.length];
  return `CP-${out}`;
}

function lagosParts(iso: string): Record<string, string> {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return {};
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) parts[part.type] = part.value;
  return parts;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const p = lagosParts(iso);
  if (!p.day) return "—";
  return `${p.day} ${p.month} ${p.year}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const p = lagosParts(iso);
  if (!p.day) return "—";
  const ampm = (p.dayPeriod ?? "").toUpperCase();
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${ampm}`.trim();
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const p = lagosParts(iso);
  if (!p.hour) return "—";
  return `${p.hour}:${p.minute} ${(p.dayPeriod ?? "").toUpperCase()}`.trim();
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "—";
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

export function timeUntil(iso: string | null | undefined): { text: string; overdue: boolean } {
  if (!iso) return { text: "No due time", overdue: false };
  const diff = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diff)) return { text: "No due time", overdue: false };
  const abs = Math.abs(diff);
  const hours = Math.floor(abs / 3_600_000);
  const minutes = Math.floor(abs / 60_000);
  let text = "";
  if (hours >= 24) text = `${Math.floor(hours / 24)}d ${hours % 24}h`;
  else if (hours >= 1) text = `${hours}h ${minutes % 60}m`;
  else text = `${Math.max(1, minutes)}m`;
  return diff < 0 ? { text: `${text} overdue`, overdue: true } : { text: `Due in ${text}`, overdue: false };
}

export function truncate(text: string, max = 120): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export function initials(name: string | null | undefined): string {
  const parts = String(name ?? "")
    .replace(/[^a-zA-Z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !["engr", "dr", "mr", "mrs", "ms", "prof"].includes(w.toLowerCase()));
  if (parts.length === 0) return "CP";
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function titleCase(input: string): string {
  return input.replace(/\w\S*/g, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase());
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function todayInLagos(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
