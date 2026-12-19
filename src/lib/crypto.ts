import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { normalizePhone, normalizeTaxId } from "./format";

function secret(): string {
  return process.env.AUTH_SECRET || "civicpulse-demo-secret-change-before-production";
}

export function sha256Hex(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}

export function keyedHash(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function hashPhone(phone: string): string {
  const normalized = normalizePhone(phone) ?? phone.replace(/\D/g, "");
  return keyedHash(`phone:v1:${normalized}`);
}

export function hashTaxId(taxId: string): string {
  const normalized = normalizeTaxId(taxId) ?? taxId.replace(/\D/g, "");
  return keyedHash(`tax:v1:${normalized}`);
}

export function hashOtp(phone: string, code: string, purpose: string): string {
  const normalized = normalizePhone(phone) ?? phone.replace(/\D/g, "");
  return keyedHash(`otp:v1:${normalized}:${purpose}:${code}`);
}

export function safeEqualHex(a: string, b: string): boolean {
  try {
    const left = Buffer.from(a, "hex");
    const right = Buffer.from(b, "hex");
    return left.length === right.length && timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

export function generateOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [salt, expectedHex] = stored.split(":");
    if (!salt || !expectedHex) return false;
    const expected = Buffer.from(expectedHex, "hex");
    const actual = scryptSync(password, salt, 64);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}
