import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { seedDatabase } from "./seed";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'official')),
  name TEXT,
  phone_hash TEXT UNIQUE,
  phone_last4 TEXT,
  phone_verified_at TEXT,
  email TEXT UNIQUE,
  password_hash TEXT,
  title TEXT,
  tax_id_hash TEXT,
  tax_id_last4 TEXT,
  tax_verified_at TEXT,
  tax_verified_method TEXT,
  trust_score INTEGER NOT NULL DEFAULT 55,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'phone',
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_lookup ON otp_codes(phone_hash, purpose, created_at);

CREATE TABLE IF NOT EXISTS facilities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('hospital', 'infrastructure')),
  name TEXT NOT NULL,
  short_name TEXT,
  category TEXT,
  lga TEXT NOT NULL,
  address TEXT,
  description TEXT,
  meta_json TEXT,
  is_featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('hospital', 'infrastructure')),
  reporter_id INTEGER NOT NULL REFERENCES users(id),
  facility_id INTEGER REFERENCES facilities(id),
  asset_name TEXT NOT NULL,
  asset_type TEXT,
  department TEXT,
  reporter_type TEXT,
  visit_date TEXT,
  lga TEXT,
  location_detail TEXT,
  issue_category TEXT NOT NULL,
  overall_rating INTEGER,
  ratings_json TEXT,
  would_recommend INTEGER,
  severity TEXT,
  narrative TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','in_review','assigned','in_progress','resolved','needs_info','closed')),
  priority TEXT NOT NULL CHECK (priority IN ('critical','high','medium','low')),
  priority_score INTEGER NOT NULL,
  ai_category TEXT NOT NULL,
  ai_summary TEXT NOT NULL,
  ai_confidence REAL NOT NULL,
  ai_sentiment TEXT NOT NULL,
  ai_urgency INTEGER NOT NULL,
  ai_spam_score REAL NOT NULL,
  ai_flags_json TEXT NOT NULL DEFAULT '[]',
  ai_indicators_json TEXT NOT NULL DEFAULT '[]',
  ai_model TEXT NOT NULL,
  ai_duplicate_refs_json TEXT NOT NULL DEFAULT '[]',
  assigned_department TEXT,
  official_response TEXT,
  resolution_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  acknowledged_at TEXT,
  resolved_at TEXT,
  sla_due_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reports_queue ON reports(status, priority_score DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_reporter ON reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_kind ON reports(kind, created_at);

CREATE TABLE IF NOT EXISTS evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('image', 'video')),
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  width INTEGER,
  height INTEGER,
  quality TEXT CHECK (quality IN ('good', 'fair', 'poor')),
  brightness REAL,
  sharpness REAL,
  d_hash TEXT,
  sha256 TEXT NOT NULL,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_evidence_report ON evidence(report_id);
CREATE INDEX IF NOT EXISTS idx_evidence_sha ON evidence(sha256);

CREATE TABLE IF NOT EXISTS report_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('system', 'reporter', 'official')),
  actor_id INTEGER,
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_report ON report_events(report_id, created_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  meta_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
`;

const globalForDb = globalThis as unknown as {
  __civicpulseDb?: Database.Database;
};

function resolveDbPath(): string {
  if (process.env.DATABASE_PATH) return process.env.DATABASE_PATH;
  const tempPath = path.join(os.tmpdir(), "civicpulse.db");
  if (process.env.VERCEL) return tempPath;
  const localPath = path.join(process.cwd(), "data", "civicpulse.db");
  try {
    const dir = path.dirname(localPath);
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return localPath;
  } catch {
    return tempPath;
  }
}

export function getDb(): Database.Database {
  if (!globalForDb.__civicpulseDb) {
    // Serverless hosts (for example Vercel) have a read-only project folder.
    // Use the writable temp folder when the project folder cannot be written to.
    // The demo data is seeded on first use.
    const dbPath = resolveDbPath();
    try {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    } catch {
      // The temp folder already exists.
    }
    const db = new Database(dbPath);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");
    db.exec(SCHEMA);
    seedDatabase(db);
    globalForDb.__civicpulseDb = db;
  }
  return globalForDb.__civicpulseDb;
}

export function logAudit(
  db: Database.Database,
  input: {
    actorId?: number | null;
    action: string;
    entityType?: string | null;
    entityId?: string | number | null;
    meta?: Record<string, unknown>;
  },
): void {
  try {
    db.prepare(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      input.actorId ?? null,
      input.action,
      input.entityType ?? null,
      input.entityId != null ? String(input.entityId) : null,
      JSON.stringify(input.meta ?? {}),
      new Date().toISOString(),
    );
  } catch {
    // Audit logging must never break a citizen's report.
  }
}
