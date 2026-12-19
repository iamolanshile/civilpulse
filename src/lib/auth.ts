import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "./db";
import { generateSessionToken, sha256Hex } from "./crypto";
import type { SafeUser } from "./types";

export const SESSION_COOKIE = "civicpulse_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface UserRow {
  id: number;
  role: "citizen" | "official";
  name: string | null;
  phone_hash: string | null;
  phone_last4: string | null;
  phone_verified_at: string | null;
  email: string | null;
  password_hash: string | null;
  title: string | null;
  tax_id_hash: string | null;
  tax_id_last4: string | null;
  tax_verified_at: string | null;
  tax_verified_method: string | null;
  trust_score: number;
  created_at: string;
}

export function toSafeUser(row: UserRow): SafeUser {
  return {
    id: row.id,
    role: row.role,
    name: row.name,
    phoneLast4: row.phone_last4,
    phoneVerified: Boolean(row.phone_verified_at),
    taxVerified: Boolean(row.tax_verified_at),
    taxIdLast4: row.tax_id_last4,
    email: row.email,
    title: row.title,
    trustScore: row.trust_score,
  };
}

export function createSession(userId: number): { token: string; expiresAt: string } {
  const db = getDb();
  const token = generateSessionToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
  ).run(sha256Hex(token), userId, expiresAt, now.toISOString());
  // Opportunistic cleanup of expired sessions.
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now.toISOString());
  return { token, expiresAt };
}

export function getUserByToken(token: string | undefined | null): SafeUser | null {
  if (!token) return null;
  const db = getDb();
  const tokenHash = sha256Hex(token);
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(tokenHash, new Date().toISOString()) as UserRow | undefined;
  if (!row) return null;
  return toSafeUser(row);
}

export function destroySessionByToken(token: string | undefined | null): void {
  if (!token) return;
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256Hex(token));
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const store = await cookies();
  return getUserByToken(store.get(SESSION_COOKIE)?.value);
}

export async function requireOfficial(): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "official") redirect("/official");
  return user;
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.CIVICPULSE_SECURE_COOKIES === "1",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.CIVICPULSE_SECURE_COOKIES === "1",
    path: "/",
    maxAge: 0,
  });
}
