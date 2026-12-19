import { assessImageQuality } from "./ai";
import { sha256Hex } from "./crypto";
import type { EvidenceKind, ImageQuality } from "./types";

export const MAX_EVIDENCE_FILES = 3;
export const MAX_EVIDENCE_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_EVIDENCE_TOTAL_BYTES = 9 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"];
export const ALLOWED_VIDEO_MIME = ["video/mp4", "video/webm", "video/quicktime"];

export interface PreparedEvidence {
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
  sha256: string;
  data: Buffer;
}

function sniffMime(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
      buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
    );
  }
  if (mime === "image/webp") {
    return buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (mime === "video/mp4" || mime === "video/quicktime") {
    return buf.subarray(4, 8).toString("ascii") === "ftyp";
  }
  if (mime === "video/webm") {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  return false;
}

function cleanFileName(input: unknown): string {
  const raw = typeof input === "string" ? input : "evidence";
  const base = raw.split(/[\\/]/).pop() ?? "evidence";
  return base.replace(/[^\w.\- ()]/g, "_").slice(0, 100) || "evidence";
}

function finiteOrNull(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100));
}

function integerOrNull(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Validates and decodes evidence uploads. Never trusts the browser's MIME type
 * or size: magic bytes and decoded length are checked on the server.
 */
export function prepareEvidence(
  rawList: unknown,
): { items: PreparedEvidence[]; errors: string[] } {
  const errors: string[] = [];
  const items: PreparedEvidence[] = [];
  if (rawList == null) return { items, errors };
  if (!Array.isArray(rawList)) {
    return { items, errors: ["Attachments could not be read."] };
  }
  if (rawList.length > MAX_EVIDENCE_FILES) {
    return { items, errors: [`Attach up to ${MAX_EVIDENCE_FILES} files.`] };
  }

  let totalBytes = 0;
  for (const raw of rawList) {
    if (!raw || typeof raw !== "object") {
      errors.push("One attachment could not be read.");
      continue;
    }
    const item = raw as Record<string, unknown>;
    const kind = item.kind === "video" ? "video" : item.kind === "image" ? "image" : null;
    const mime = typeof item.mimeType === "string" ? item.mimeType.toLowerCase() : "";
    if (!kind) {
      errors.push("Unsupported attachment type.");
      continue;
    }
    const allowed = kind === "image" ? ALLOWED_IMAGE_MIME : ALLOWED_VIDEO_MIME;
    if (!allowed.includes(mime)) {
      errors.push("Unsupported file format. Use JPG, PNG or WebP images, or MP4, WebM or MOV video.");
      continue;
    }
    const dataUrl = typeof item.dataUrl === "string" ? item.dataUrl : "";
    const prefix = `data:${mime};base64,`;
    if (!dataUrl.startsWith(prefix)) {
      errors.push("One attachment is not valid.");
      continue;
    }
    const base64 = dataUrl.slice(prefix.length);
    if (base64.length > Math.ceil((MAX_EVIDENCE_FILE_BYTES * 4) / 3) + 16) {
      errors.push("Each file must be 5 MB or smaller.");
      continue;
    }
    let data: Buffer;
    try {
      data = Buffer.from(base64, "base64");
    } catch {
      errors.push("One attachment is not valid.");
      continue;
    }
    if (data.length === 0 || data.length > MAX_EVIDENCE_FILE_BYTES) {
      errors.push("Each file must be 5 MB or smaller.");
      continue;
    }
    totalBytes += data.length;
    if (totalBytes > MAX_EVIDENCE_TOTAL_BYTES) {
      errors.push("Attachments are too large together. Keep the total under 9 MB.");
      break;
    }
    if (!sniffMime(data, mime)) {
      errors.push("A file's content does not match its format.");
      continue;
    }

    const brightness = kind === "image" ? finiteOrNull(item.brightness, 0, 255) : null;
    const sharpness = kind === "image" ? finiteOrNull(item.sharpness, 0, 100) : null;
    const dHash =
      kind === "image" && typeof item.dHash === "string" && /^[0-9a-f]{16}$/i.test(item.dHash)
        ? item.dHash.toLowerCase()
        : null;

    items.push({
      kind,
      originalName: cleanFileName(item.originalName),
      mimeType: mime,
      sizeBytes: data.length,
      width: integerOrNull(item.width, 0, 20000),
      height: integerOrNull(item.height, 0, 20000),
      quality: kind === "image" ? assessImageQuality(brightness, sharpness) : null,
      brightness,
      sharpness,
      dHash,
      sha256: sha256Hex(data),
      data,
    });
  }

  return { items, errors };
}
