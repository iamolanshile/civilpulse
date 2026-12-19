import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Cpu,
  Database,
  FileText,
  FlaskConical,
  Gauge,
  HeartPulse,
  Info,
  KeyRound,
  Landmark,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Timer,
  Users,
  Wrench,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { DEMO_OFFICIAL } from "@/lib/demo";
import styles from "./blueprint.module.css";

export const metadata: Metadata = {
  title: "Solution blueprint — CivicPulse AI",
  description:
    "Architecture, AI triage, verification, database schema, government dashboard, roadmap and security model for CivicPulse AI.",
};

const TOC = [
  ["problem", "The problem & principles", "01"],
  ["architecture", "System architecture", "02"],
  ["mvp", "MVP features", "03"],
  ["ai", "AI triage layer", "04"],
  ["flows", "User flows", "05"],
  ["trust", "Verification & trust", "06"],
  ["stack", "Tech stack", "07"],
  ["data", "Database schema", "08"],
  ["ui", "Mobile UI/UX", "09"],
  ["dashboard", "Government dashboard", "10"],
  ["roadmap", "24–48 hour roadmap", "11"],
  ["security", "Security & privacy", "12"],
  ["limits", "Prototype limits", "13"],
  ["sources", "Sources & context", "14"],
] as const;

const ADAPTER_ROWS = [
  ["SMS one-time codes", "Simulated. The 6-digit code is shown on screen and pre-filled.", "SMS gateway with delivery reports and expiry."],
  ["Tax ID check", "Allowlisted fake registry with 3 test records. TIN and full name must match exactly.", "KW-IRS TIN API with citizen consent and audit trail."],
  ["AI triage", "Local rules engine, civicpulse-triage-v1. No API key.", "Same output shape, plus multilingual LLM and vision checks in front."],
  ["Evidence storage", "SQLite BLOB. Up to 3 files, 5 MB each, 9 MB total.", "Object storage with signed URLs and malware scan."],
  ["Notifications", "Status on screen and a tracking code.", "SMS or WhatsApp updates for reporters and desk alerts."],
  ["Official accounts", "One seeded demo official. Password hashed with scrypt.", "MDA single sign-on, role-based access and staff directory."],
];

const AI_ROWS = [
  {
    name: "Topic classification",
    method: "Weighted keyword lexicon for 9 hospital and 9 infrastructure topics, with negation handling. Compares the reporter's chosen topic with the text and can re-categorise.",
    next: "Fine-tuned multilingual classifier (English, Yoruba, Hausa, Pidgin) with an LLM fallback for mixed language.",
  },
  {
    name: "Tone & urgency",
    method: "Positive, negative and urgent term lists produce a tone score (−1 to +1) and an urgency level from 0 to 5. Urgency adds up to +25 to the priority score.",
    next: "Model-based severity extraction with negation and understatement handling, trained on local examples.",
  },
  {
    name: "Spam & manipulation",
    method: "Phone numbers, links, spam terms, ≥60% capital letters, repeated characters and threat words raise a 0–1 spam score. At 0.5 or more the report is flagged and loses 28 points.",
    next: "Coordinated-behaviour detection across accounts, devices and time windows.",
  },
  {
    name: "Duplicate reports",
    method: "Compares with same-track reports from the last 30 days. Needs 6+ meaningful words per report, 4+ shared words and a similarity of 0.45 or more (Jaccard + containment + same-asset bonus). Top 2 matches are linked; score drops 12.",
    next: "Sentence embeddings plus geo-cell and asset clustering to group many reports into one case.",
  },
  {
    name: "Reused evidence",
    method: "SHA-256 fingerprint and perceptual dHash are stored for every file. A file seen on another report is flagged and loses 12 points.",
    next: "Cross-report perceptual matching, EXIF inspection and reverse-image checks.",
  },
  {
    name: "Image quality",
    method: "The browser measures brightness and sharpness. Images are resized to 1280px JPEG. Dark or blurry files earn a warning, not a rejection.",
    next: "On-device preview guidance (for example, “move closer, steady the phone”) before upload.",
  },
  {
    name: "Priority score",
    method: "Weighted rules give 5–98. Critical is 82+, high 62+, medium 45+, low below 45. Safety floors make sure real emergencies are not buried.",
    next: "Calibrated model trained on how officers actually triage, with regular bias and drift checks.",
  },
  {
    name: "Summary & indicators",
    method: "A clear template summary plus short evidence chips (phone verified, image check passed, possible duplicate, low detail) so an officer can check the reasoning.",
    next: "LLM summary with links back to the exact sentence it came from.",
  },
];

const BANDS = [
  ["Critical", "82–98", "4 hours", "Risk to life or a major service failure. Act now."],
  ["High", "62–81", "24 hours", "Serious problem that affects many people. Handle today."],
  ["Medium", "45–61", "72 hours", "Real issue with a workaround or limited spread."],
  ["Low", "5–44", "7 days", "Routine, low-detail or low-risk report."],
];

const THREAT_ROWS = [
  ["Fake or stolen identity", "Every reporter signs in with a Kwara Tax ID check: 10-digit TIN plus exact full name against a simulated registry, rate limited per IP. The TIN is the unique identity of the reporter. The TIN is stored as a hash plus the last four digits."],
  ["One person floods the system", "In-memory rate limits on code requests and submissions. A trust score starts at 55 for every account. Every action is logged."],
  ["Same photo used again", "SHA-256 and dHash on every file. Reuse across reports is flagged, shown as a red indicator and cuts the priority score by 12."],
  ["Copy-paste or duplicate reports", "30-day text similarity check. Matches are linked on the case, marked “possible duplicate” and ranked lower. A human still reviews them."],
  ["Abusive, threatening or promotional text", "Spam and threat signals are flagged for review. Flagged reports are never auto-rejected; they stay in the queue and a person decides."],
  ["Low-effort one-liners", "Short accounts get a “low detail” flag and lose 8 points. Officials can set the case to Needs more info and ask a public question."],
  ["Impersonating an official", "Officials are created by an administrator in the prototype. Every official endpoint checks the session role. Production moves to MDA single sign-on."],
];

const STACK_ROWS = [
  ["Frontend", "Next.js 16.5 App Router, React 19.3, TypeScript 5.9", "One codebase for pages and API. Server rendering gives a fast first load on mobile networks."],
  ["Styling", "Custom CSS Modules and local fonts (Manrope, Newsreader)", "No UI framework to download. Small pages, full design control, works offline."],
  ["Database", "SQLite with better-sqlite3 13.2", "Zero setup, one file, real transactions. Clear path to PostgreSQL at scale."],
  ["AI", "Local TypeScript rules engine", "No API key or internet needed at the venue. Explainable and deterministic for judges."],
  ["Auth & sessions", "Database sessions, HTTP-only cookie, scrypt password hashes", "Simple and inspectable. No third-party auth dependency for the demo."],
  ["Evidence handling", "Validation and hashing in Node (SHA-256, dHash)", "Rejects disguised files, detects reused photos and keeps evidence private."],
  ["Rate limiting", "In-memory sliding window", "Enough for a single-process demo. Production replaces it with Redis."],
  ["Hosting", "Any Node 20+ host or VM: npm run build && npm start", "Portable. No managed services are required to run the prototype."],
];

const SCHEMA_ROWS = [
  ["app_meta", "Build and demo markers", "key, value"],
  ["users", "Citizens and officials", "id, role, name, phone_hash, phone_last4, phone_verified_at, email, password_hash, title, tax_id_hash, tax_id_last4, tax_verified_at, trust_score, created_at"],
  ["sessions", "Server-side login sessions", "token_hash (PK), user_id, expires_at, created_at"],
  ["otp_codes", "Hashed one-time phone codes", "id, phone_hash, code_hash, purpose, expires_at, attempts, consumed_at, created_at"],
  ["facilities", "Hospital and asset catalogue", "id, slug, kind, name, short_name, category, lga, address, description, meta_json, is_featured"],
  ["reports", "Core case record", "id, ref, kind, reporter_id, facility_id, asset_name, asset_type, department, reporter_type, visit_date, lga, location_detail, issue_category, overall_rating, ratings_json, would_recommend, severity, narrative, status, priority, priority_score, ai_* fields, assigned_department, official_response, resolution_note, created_at, updated_at, acknowledged_at, resolved_at, sla_due_at"],
  ["evidence", "Private files attached to a report", "id, report_id, kind, original_name, mime_type, size_bytes, width, height, quality, brightness, sharpness, d_hash, sha256, data (BLOB), created_at"],
  ["report_events", "Public case timeline", "id, report_id, actor_type, actor_id, event_type, message, is_public, created_at"],
  ["audit_logs", "Internal accountability trail", "id, actor_id, action, entity_type, entity_id, meta_json, created_at"],
];

const FLOW_HOSPITAL = [
  "Open /report/hospital and sign in with your Kwara Tax ID: 10-digit TIN plus full name, checked against the simulated registry. Senator Oluremi Tinubu Hospital is pre-selected. You may choose another public hospital.",
  "Step 1, Your visit: hospital, department or unit, whether you were a patient, visitor or caregiver, and the visit date.",
  "Step 2, Ratings & story: overall stars, four ratings (staff professionalism, cleanliness, waiting time, facility condition), recommendation, main concern, your story and up to 3 files.",
  "Step 3, Review & send: check the AI preview and consent. Submit. The server returns a reference such as CP-7K2M9A.",
  "Success screen: shows the reference, priority band, expected response time and a button to track the report.",
  "Follow up: open /track and enter the CP-XXXXXX code. No login is needed. Status, desk, deadline and public updates are visible.",
];

const FLOW_INFRA = [
  "Open /report/infrastructure and sign in with your Kwara Tax ID: the 10-digit TIN and full name, checked against the simulated registry.",
  "Step 1, Asset & location: asset type, asset name, LGA (all 16), street or landmark, severity and date observed.",
  "Step 2, Issue & story: issue category, what you saw (25–2,000 characters) and up to 3 files.",
  "Step 3, Review & send: check the AI preview, consent and submit.",
  "Success screen: shows the reference, priority band, suggested government desk and a tracking link.",
  "Follow up: tracking shows the public record. Officials see your identity and evidence. The public never does.",
];

const FLOW_OFFICIAL = [
  "Open /official and sign in with an official account. In the demo the fields are pre-filled.",
  "Dashboard loads summary cards, a critical alert banner and the queue sorted by priority score or deadline.",
  "Narrow the list with tabs (Open, Urgent, Hospital, Infrastructure, Resolved, All) or search by reference, asset, LGA or category.",
  "Open a case: story, ratings or asset facts, evidence gallery, AI triage card, public timeline and reporter trust card.",
  "Act: set status, choose a responsible desk and write a public update. Resolved needs a resolution note. Needs more info needs a question to the reporter.",
  "Save: the API writes a timeline event and an audit entry. The public tracking page shows the change at once.",
];

export default function BlueprintPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className={styles.main}>
        {/* ───────────── Hero ───────────── */}
        <section className={styles.hero}>
          <div className={`container ${styles.heroInner}`}>
            <div className={styles.heroMain}>
              <span className={`eyebrow eyebrowOnDark ${styles.heroKicker}`}>Solution blueprint · Govern track</span>
              <h1 className={styles.heroTitle}>
                Verified feedback for the services <em>public money</em> builds.
              </h1>
              <p className={styles.heroLead}>
                CivicPulse AI closes the gap between the people who use public services and the officials paid to run
                them. Patients and visitors rate hospital care. Tax-verified citizens report infrastructure. AI sorts,
                checks and ranks every report. Officials act in the open, and every step is recorded.
              </p>
              <div className={styles.heroActions}>
                <Link href="/report/hospital" className="btn btnLime btnLg">
                  Try a hospital report <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
                <Link href="/dashboard" className="btn btnOutlineLight btnLg">
                  Open official dashboard
                </Link>
              </div>
              <div className={styles.heroMeta}>
                <span><FlaskConical size={14} aria-hidden="true" /> Working prototype, not slides</span>
                <span><Cpu size={14} aria-hidden="true" /> Local AI triage, no API key</span>
                <span><Database size={14} aria-hidden="true" /> SQLite, one command to run</span>
              </div>
            </div>
            <aside className={styles.heroCard} aria-label="At a glance">
              <span className={styles.heroCardLabel}>At a glance</span>
              <dl className={styles.heroCardList}>
                <div><dt>Two tracks</dt><dd>Hospital experience · Public infrastructure</dd></div>
                <div><dt>Identity</dt><dd>Verified Kwara Tax ID (TIN + full name) for every reporter.</dd></div>
                <div><dt>Output</dt><dd>Prioritised case, public timeline, audit log</dd></div>
                <div><dt>Demo data</dt><dd>15 sample reports across 6 LGAs</dd></div>
                <div><dt>Built for</dt><dd>Kwara AI Summit 2.0 · 18–19 Dec 2026 · Ilorin</dd></div>
              </dl>
            </aside>
          </div>
        </section>

        <div className={`container ${styles.doc}`}>
          <aside className={styles.toc} aria-label="On this page">
            <span className={styles.tocTitle}>Contents</span>
            <nav className={styles.tocNav}>
              {TOC.map(([id, label, num]) => (
                <a key={id} href={`#${id}`} className={styles.tocLink}>
                  <span>{num}</span>
                  {label}
                </a>
              ))}
            </nav>
            <div className={styles.tocCta}>
              <strong>See it run</strong>
              <p>Five sample reports, one demo official, no setup.</p>
              <Link href="/official" className={styles.tocCtaLink}>
                Official login <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </aside>

          <div className={styles.docBody}>
            {/* ───────────── 01 Problem ───────────── */}
            <section id="problem" className={styles.section}>
              <span className={styles.sectionNum}>01 · The problem</span>
              <h2 className={styles.sectionTitle}>Feedback exists. Credible feedback does not.</h2>
              <p className={styles.lead}>
                Government built the 114-bed Senator Oluremi Tinubu Hospital, roads, drains, schools and water points
                with taxpayers&rsquo; money. What government rarely gets is a steady, trustworthy stream of evidence
                about how those assets work for the people who use them. Social media gives volume, not credibility.
              </p>
              <div className={`${styles.grid3} ${styles.issueGrid}`}>
                <div className={styles.issueCard}>
                  <span className={styles.issueIcon}><AlertTriangle size={17} aria-hidden="true" /></span>
                  <h3>Claims without proof</h3>
                  <p>Anyone can post anything about a facility. There is no identity, no evidence and no follow-up.</p>
                </div>
                <div className={styles.issueCard}>
                  <span className={styles.issueIcon}><Gauge size={17} aria-hidden="true" /></span>
                  <h3>No shared priority</h3>
                  <p>Officials cannot compare a rumour with an emergency. Complaints arrive in many formats and get lost.</p>
                </div>
                <div className={styles.issueCard}>
                  <span className={styles.issueIcon}><Timer size={17} aria-hidden="true" /></span>
                  <h3>No visible closure</h3>
                  <p>A citizen cannot tell whether a report was seen, assigned, fixed or ignored.</p>
                </div>
              </div>
              <h3 className={styles.subhead}>Six principles that shape every screen</h3>
              <div className={styles.principleGrid}>
                {[
                  ["Verified before heard", "Every reporter proves a phone number. Infrastructure reports also need a verified Tax ID."],
                  ["Evidence over opinion", "Photos, dates, location detail and specific ratings carry more weight than a one-line rant."],
                  ["AI assists, people decide", "AI sorts, summarises and scores. It never rejects a report or closes a case."],
                  ["One public record", "Every status change becomes a dated timeline event that the reporter and the public can read."],
                  ["Privacy by default", "Public tracking hides the reporter, the evidence and the full story. Officials see what they need."],
                  ["Honest prototype", "Simulated checks and sample records are labelled everywhere. Nothing pretends to be live government data."],
                ].map(([title, text]) => (
                  <div key={title} className={styles.principle}>
                    <span className={styles.principleIcon}><Check size={13} aria-hidden="true" /></span>
                    <div>
                      <strong>{title}</strong>
                      <p>{text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className={styles.callout}>
                <Info size={17} aria-hidden="true" />
                <p>
                  <strong>Scope of this prototype.</strong> Only citizens with a verified Kwara Tax ID can report:
                  patients, visitors and caregivers for hospital feedback, and citizens for infrastructure. The TIN is
                  the unique identity of the reporter. Every dashboard record is sample data. CivicPulse AI is an
                  independent hackathon project, not an official government portal.
                </p>
              </div>
            </section>

            {/* ───────────── 02 Architecture ───────────── */}
            <section id="architecture" className={styles.section}>
              <span className={styles.sectionNum}>02 · System architecture</span>
              <h2 className={styles.sectionTitle}>One app, one process, a clear path through every report.</h2>
              <p className={styles.lead}>
                CivicPulse AI is a single Next.js application. Pages render on the server, API routes run in the same
                Node process, and SQLite stores the data in one file. That makes it fast to start, possible to run
                offline at the summit, and easy to inspect.
              </p>

              <div className={styles.archGrid}>
                <div className={styles.archLayer}>
                  <span className={styles.archTag}><Smartphone size={13} aria-hidden="true" /> Client</span>
                  <h3>Mobile-first web app</h3>
                  <ul>
                    <li>Next.js 16 App Router and React 19.</li>
                    <li>Server components load data. Client components run forms.</li>
                    <li>Images compressed in the browser to max 1280px JPEG.</li>
                    <li>Public pages: home, report forms, tracking, blueprint.</li>
                    <li>Official pages: login, priority queue, case detail.</li>
                  </ul>
                </div>
                <div className={styles.archArrow} aria-hidden="true"><ArrowRight size={20} /></div>
                <div className={styles.archLayer}>
                  <span className={styles.archTag}><Cpu size={13} aria-hidden="true" /> Application</span>
                  <h3>Route handlers &amp; domain logic</h3>
                  <ul>
                    <li>API routes for OTP, Tax ID, session, reports, evidence and tracking.</li>
                    <li>Session cookie: HTTP-only, SameSite=Lax.</li>
                    <li>Server checks session, role and every input field.</li>
                    <li>In-memory rate limits on OTP and submissions.</li>
                    <li>Evidence checked by file signature, size and hash.</li>
                    <li>civicpulse-triage-v1 scores every new report.</li>
                  </ul>
                </div>
                <div className={styles.archArrow} aria-hidden="true"><ArrowRight size={20} /></div>
                <div className={styles.archLayer}>
                  <span className={styles.archTag}><Database size={13} aria-hidden="true" /> Data</span>
                  <h3>SQLite, seeded on first run</h3>
                  <ul>
                    <li>better-sqlite3 at data/civicpulse.db.</li>
                    <li>9 tables, created and seeded automatically.</li>
                    <li>Evidence stored as BLOBs with SHA-256 and dHash.</li>
                    <li>Queue index on status, score and date.</li>
                    <li>Public timeline in report_events. Audit in audit_logs.</li>
                    <li>Production path: PostgreSQL plus object storage.</li>
                  </ul>
                </div>
              </div>

              <div className={styles.aiBand}>
                <span className={styles.aiBandIcon}><Sparkles size={19} aria-hidden="true" /></span>
                <div className={styles.aiBandText}>
                  <strong>AI triage layer — runs inside the report endpoint before the row is saved</strong>
                  <p>
                    analyzeReport() classifies the topic, reads tone and urgency, scans for spam, checks duplicates and
                    reused evidence, then returns a priority score, a suggested desk and a response target. No external
                    API. The same input gives the same result.
                  </p>
                </div>
                <a href="#ai" className={styles.aiBandLink}>
                  How the AI works <ArrowRight size={14} aria-hidden="true" />
                </a>
              </div>

              <h3 className={styles.subhead}>One report, end to end</h3>
              <ol className={styles.steps}>
                {[
                  ["Verify", "Kwara Tax ID check (TIN + full name) creates a session for every reporter."],
                  ["Collect", "Three short form steps. Evidence is compressed and fingerprinted before upload."],
                  ["Validate", "The server checks the session, allowed values, file signatures and size limits."],
                  ["Triage", "The engine returns category, tone, urgency, spam risk, duplicate refs, score, desk and SLA."],
                  ["Save", "One database transaction writes the report, evidence, timeline events and audit entry."],
                  ["Track", "A CP-XXXXXX reference opens a public page with status, desk, deadline and updates only."],
                  ["Act", "An official reviews the case, sets status, assigns a desk and posts a public update."],
                  ["Close the loop", "Each change adds a public timeline event. The reporter sees it on the tracking page."],
                ].map(([title, text], index) => (
                  <li key={title} className={styles.stepItem}>
                    <span className={styles.stepNum}>{index + 1}</span>
                    <div>
                      <strong>{title}</strong>
                      <p>{text}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <h3 className={styles.subhead}>What is real and what is simulated</h3>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Capability</th>
                      <th scope="col">In this prototype</th>
                      <th scope="col">In production</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ADAPTER_ROWS.map(([cap, now, next]) => (
                      <tr key={cap}>
                        <td><strong>{cap}</strong></td>
                        <td>{now}</td>
                        <td>{next}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* ───────────── 03 MVP ───────────── */}
            <section id="mvp" className={styles.section}>
              <span className={styles.sectionNum}>03 · MVP features</span>
              <h2 className={styles.sectionTitle}>What works now, and what comes after the summit.</h2>
              <p className={styles.lead}>
                The hackathon MVP is a complete reporting loop: verify, report, triage, track and act. Everything in
                the left column is built and usable in this prototype.
              </p>
              <div className={styles.grid2}>
                <div className={styles.card}>
                  <div className={styles.cardHead}>
                    <span className={styles.cardIcon}><Check size={16} aria-hidden="true" /></span>
                    <div>
                      <h3>Built in this prototype</h3>
                      <p>Ready for the demo.</p>
                    </div>
                  </div>
                  <ul className={styles.checkList}>
                    <li><strong>Verified entry.</strong> Simulated Tax ID check for every reporter: 10-digit TIN plus exact full name against the demo registry. The TIN is the unique identity of the reporter. Rate limited per IP.</li>
                    <li><strong>Hospital reporting.</strong> Three steps, overall stars and four ratings, recommendation, topic, story, up to 3 files. Remi Tinubu Hospital is the default.</li>
                    <li><strong>Infrastructure reporting.</strong> 9 asset types, all 16 LGAs, location detail, severity, story and files.</li>
                    <li><strong>Evidence pipeline.</strong> JPEG, PNG, WebP, MP4, WebM, QuickTime. Max 3 files, 5 MB each, 9 MB total. SHA-256 and dHash. Brightness and sharpness quality check.</li>
                    <li><strong>AI triage.</strong> Category, tone, urgency, spam risk, duplicates, priority score, SLA, suggested desk, summary and indicators.</li>
                    <li><strong>Public tracking.</strong> CP-XXXXXX page with status, timeline, desk, deadline and official responses. No personal data.</li>
                    <li><strong>Official dashboard.</strong> Summary cards, critical banner, filter tabs, search, sort, LGA and category insights, priority queue.</li>
                    <li><strong>Case action and audit.</strong> Status, desk, public update, resolution note, timeline event and audit entry.</li>
                  </ul>
                </div>
                <div className={`${styles.card} ${styles.cardQuiet}`}>
                  <div className={styles.cardHead}>
                    <span className={`${styles.cardIcon} ${styles.cardIconQuiet}`}><Plus size={16} aria-hidden="true" /></span>
                    <div>
                      <h3>Production v1</h3>
                      <p>After the summit, with partners.</p>
                    </div>
                  </div>
                  <ul className={styles.plusList}>
                    <li><strong>Real SMS gateway</strong> for one-time codes and status updates.</li>
                    <li><strong>KW-IRS TIN API</strong> with consent and an audit trail, plus NIN or CAC checks for organisations.</li>
                    <li><strong>Object storage</strong> with signed URLs, encryption at rest and malware scanning.</li>
                    <li><strong>LLM and vision layer</strong> behind the same triage output, for multilingual text and photo checks.</li>
                    <li><strong>Reporter notifications</strong> by SMS or WhatsApp when the status changes.</li>
                    <li><strong>PWA and offline drafts</strong>, plus a short-code or USSD intake for low-bandwidth areas.</li>
                    <li><strong>MDA single sign-on and roles</strong> for desk officers, supervisors and auditors.</li>
                    <li><strong>SLA escalation, exports and published scorecards</strong> for each hospital and ministry.</li>
                  </ul>
                  <p className={styles.cardFoot}>
                    Not in the demo: live government integrations, payments, and public naming of individual staff.
                  </p>
                </div>
              </div>
            </section>

            {/* ───────────── 04 AI ───────────── */}
            <section id="ai" className={styles.section}>
              <span className={styles.sectionNum}>04 · AI triage layer</span>
              <h2 className={styles.sectionTitle}>AI that explains itself, ranks fairly and never decides alone.</h2>
              <p className={styles.lead}>
                All AI in the demo runs locally in <code className={styles.inlineCode}>src/lib/ai.ts</code> as the
                engine <code className={styles.inlineCode}>civicpulse-triage-v1 (local)</code>. It needs no API key and
                gives the same answer for the same input, so anyone can test it offline. The engine advises. An official
                decides.
              </p>

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Component</th>
                      <th scope="col">How it works in the prototype</th>
                      <th scope="col">Production upgrade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {AI_ROWS.map((row) => (
                      <tr key={row.name}>
                        <td><strong>{row.name}</strong></td>
                        <td>{row.method}</td>
                        <td>{row.next}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={styles.grid2}>
                <div>
                  <h3 className={styles.subhead}>Priority bands and response targets</h3>
                  <div className={styles.tableWrap}>
                    <table className={`${styles.table} ${styles.tableCompact}`}>
                      <thead>
                        <tr>
                          <th scope="col">Priority</th>
                          <th scope="col">Score</th>
                          <th scope="col">First response</th>
                          <th scope="col">Meaning</th>
                        </tr>
                      </thead>
                      <tbody>
                        {BANDS.map(([band, score, sla, meaning]) => (
                          <tr key={band}>
                            <td><strong>{band}</strong></td>
                            <td>{score}</td>
                            <td>{sla}</td>
                            <td>{meaning}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className={styles.card}>
                  <h3 className={styles.cardTitle}>How the score is built</h3>
                  <p className={styles.cardSub}>Starts low, rises with verified signals, falls with weak ones.</p>
                  <ul className={styles.scoreList}>
                    <li><span>Base score</span><strong>36 hospital · 34 infrastructure</strong></li>
                    <li><span>Hospital star ratings</span><strong>−14 to +22, plus up to +25 for weak areas</strong></li>
                    <li><span>Infrastructure severity</span><strong>0 to +20, plus +8 safety and +6 essential asset</strong></li>
                    <li><span>Urgent language</span><strong>Up to +25</strong></li>
                    <li><span>Evidence attached</span><strong>+2 to +4</strong></li>
                    <li><span>Verified phone · verified Tax ID</span><strong>+3 · +5</strong></li>
                    <li><span>Tone</span><strong>+4 negative · −4 positive</strong></li>
                    <li><span>Detail</span><strong>−8 low detail · +2 detailed account</strong></li>
                    <li><span>Duplicate or reused evidence</span><strong>−12 each</strong></li>
                    <li><span>Spam score 0.5 or more</span><strong>−28</strong></li>
                  </ul>
                  <p className={styles.cardFoot}>
                    Safety floors: infrastructure emergency ≥ 83, infrastructure major ≥ 64, hospital urgency 4–5 ≥ 84.
                    Final score is clamped to 5–98.
                  </p>
                </div>
              </div>

              <h3 className={styles.subhead}>What the AI never does</h3>
              <div className={styles.neverGrid}>
                {[
                  "It does not reject or delete a report. Spam-flagged reports stay in the queue with a clear warning.",
                  "It does not mark a case resolved or closed. Only an official can do that.",
                  "It does not judge staff guilt or recommend discipline.",
                  "It does not reveal reporter identity to the public.",
                  "It does not hide its reasoning. Every flag is shown as a plain-language chip.",
                ].map((line) => (
                  <div key={line} className={styles.neverItem}>
                    <span><ShieldCheck size={14} aria-hidden="true" /></span>
                    <p>{line}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* ───────────── 05 Flows ───────────── */}
            <section id="flows" className={styles.section}>
              <span className={styles.sectionNum}>05 · User flows</span>
              <h2 className={styles.sectionTitle}>Three people, one shared record.</h2>
              <p className={styles.lead}>
                The reporter needs two minutes and a phone. The official needs a clear queue and a simple way to
                respond. The public needs to see that something happened.
              </p>
              <div className={styles.flowGrid}>
                <div className={styles.flowCol}>
                  <div className={styles.flowHead}>
                    <span className={`${styles.flowIcon} ${styles.flowIconHospital}`}><HeartPulse size={17} aria-hidden="true" /></span>
                    <div><h3>Hospital reporter</h3><p>Patient, visitor or caregiver</p></div>
                  </div>
                  <div className={styles.flowGate}><KeyRound size={13} aria-hidden="true" /> Gate: Kwara Tax ID (TIN + full name, simulated).</div>
                  <ol className={styles.flowList}>
                    {FLOW_HOSPITAL.map((step, i) => (
                      <li key={step}><span>{i + 1}</span><p>{step}</p></li>
                    ))}
                  </ol>
                  <Link href="/report/hospital" className={styles.flowLink}>Open hospital form <ArrowRight size={14} aria-hidden="true" /></Link>
                </div>
                <div className={styles.flowCol}>
                  <div className={styles.flowHead}>
                    <span className={`${styles.flowIcon} ${styles.flowIconInfra}`}><Landmark size={17} aria-hidden="true" /></span>
                    <div><h3>Infrastructure reporter</h3><p>Citizen with a Kwara Tax ID</p></div>
                  </div>
                  <div className={styles.flowGate}><KeyRound size={13} aria-hidden="true" /> Gate: Kwara Tax ID (TIN + full name, simulated).</div>
                  <ol className={styles.flowList}>
                    {FLOW_INFRA.map((step, i) => (
                      <li key={step}><span>{i + 1}</span><p>{step}</p></li>
                    ))}
                  </ol>
                  <Link href="/report/infrastructure" className={styles.flowLink}>Open infrastructure form <ArrowRight size={14} aria-hidden="true" /></Link>
                </div>
                <div className={styles.flowCol}>
                  <div className={styles.flowHead}>
                    <span className={`${styles.flowIcon} ${styles.flowIconGov}`}><ShieldCheck size={17} aria-hidden="true" /></span>
                    <div><h3>Government official</h3><p>Desk officer or director</p></div>
                  </div>
                  <div className={styles.flowGate}><LockKeyhole size={13} aria-hidden="true" /> Gate: official account and session role.</div>
                  <ol className={styles.flowList}>
                    {FLOW_OFFICIAL.map((step, i) => (
                      <li key={step}><span>{i + 1}</span><p>{step}</p></li>
                    ))}
                  </ol>
                  <Link href="/official" className={styles.flowLink}>Open official login <ArrowRight size={14} aria-hidden="true" /></Link>
                </div>
              </div>
            </section>

            {/* ───────────── 06 Trust ───────────── */}
            <section id="trust" className={styles.section}>
              <span className={styles.sectionNum}>06 · Verification &amp; trust</span>
              <h2 className={styles.sectionTitle}>Trust is built in layers, not in a slogan.</h2>
              <p className={styles.lead}>
                No system can prove that every sentence is true. CivicPulse AI makes lying harder, makes evidence
                visible and makes every claim traceable to an account, a time and a responsible desk.
              </p>

              <div className={styles.grid2}>
                <div className={styles.card}>
                  <h3 className={styles.cardTitle}>Who can report</h3>
                  <ul className={styles.checkList}>
                    <li><strong>Phone verification for all reporters.</strong> A 6-digit code is sent to the phone number. In the demo the code is shown on screen. Codes expire after 10 minutes and allow 5 attempts.</li>
                    <li><strong>Tax ID for infrastructure reporters.</strong> The reporter enters a 10-digit TIN and full name. Both must match the simulated registry record exactly. A returning citizen who is already verified skips this screen. Production would bind the TIN to the authenticated taxpayer through the approved KW-IRS API.</li>
                    <li><strong>One account, many reports.</strong> The same hashed phone or TIN cannot create a new account. Rate limits cap how often one number can request codes or submit reports.</li>
                    <li><strong>Accountable officials.</strong> Official accounts are separate from citizen accounts. Every official request checks the session role on the server, not in the browser.</li>
                  </ul>
                </div>
                <div className={styles.card}>
                  <h3 className={styles.cardTitle}>What the public sees</h3>
                  <div className={styles.visibilityGrid}>
                    <div className={styles.visPublic}>
                      <span><Check size={13} aria-hidden="true" /> Public on tracking</span>
                      <ul>
                        <li>Tracking reference and report type</li>
                        <li>Hospital or asset name, LGA and category</li>
                        <li>Priority band, status and responsible desk</li>
                        <li>First response target and dates</li>
                        <li>Timeline events and official responses</li>
                        <li>Resolution note</li>
                      </ul>
                    </div>
                    <div className={styles.visPrivate}>
                      <span><LockKeyhole size={13} aria-hidden="true" /> Private to officials</span>
                      <ul>
                        <li>Reporter name, phone and Tax ID</li>
                        <li>Full story and star ratings breakdown</li>
                        <li>Evidence photos and videos</li>
                        <li>AI flags and duplicate matches</li>
                        <li>Trust score and report history</li>
                        <li>Audit trail</li>
                      </ul>
                    </div>
                  </div>
                  <p className={styles.cardFoot}>
                    The reporter gets the full picture after sending. The public gets enough to follow the case without
                    exposing anyone.
                  </p>
                </div>
              </div>

              <h3 className={styles.subhead}>Common risks and how the platform answers them</h3>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Risk</th>
                      <th scope="col">Defence in CivicPulse AI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {THREAT_ROWS.map(([risk, defence]) => (
                      <tr key={risk}>
                        <td><strong>{risk}</strong></td>
                        <td>{defence}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={`${styles.callout} ${styles.calloutQuiet}`}>
                <Info size={17} aria-hidden="true" />
                <p>
                  <strong>About the trust score.</strong> Every new account starts at 55 out of 100 and the score is
                  visible to officials on the case page. In this prototype it is a starting value, not a live
                  reputation system. Production would raise it for reports that are confirmed or resolved, and lower it
                  for flagged or false reports, with a published appeal route. A low score would never hide a report
                  from a human.
                </p>
              </div>
            </section>

            {/* ───────────── 07 Stack ───────────── */}
            <section id="stack" className={styles.section}>
              <span className={styles.sectionNum}>07 · Tech stack</span>
              <h2 className={styles.sectionTitle}>Boring, open tools chosen for a two-day build.</h2>
              <p className={styles.lead}>
                Nothing here needs a paid licence or a cloud account to run the demo. Every choice favours a fast start
                and a clear upgrade path.
              </p>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Layer</th>
                      <th scope="col">Choice</th>
                      <th scope="col">Why</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STACK_ROWS.map(([layer, choice, why]) => (
                      <tr key={layer}>
                        <td><strong>{layer}</strong></td>
                        <td>{choice}</td>
                        <td>{why}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* ───────────── 08 Data ───────────── */}
            <section id="data" className={styles.section}>
              <span className={styles.sectionNum}>08 · Database schema</span>
              <h2 className={styles.sectionTitle}>Nine tables that keep identity, evidence and history apart.</h2>
              <p className={styles.lead}>
                Identity lives in <code className={styles.inlineCode}>users</code>. Private files live in{" "}
                <code className={styles.inlineCode}>evidence</code>. The public story lives in{" "}
                <code className={styles.inlineCode}>report_events</code>. The internal accountability trail lives in{" "}
                <code className={styles.inlineCode}>audit_logs</code>.
              </p>
              <div className={styles.tableWrap}>
                <table className={`${styles.table} ${styles.tableSchema}`}>
                  <thead>
                    <tr>
                      <th scope="col">Table</th>
                      <th scope="col">Purpose</th>
                      <th scope="col">Main fields</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SCHEMA_ROWS.map(([table, purpose, fields]) => (
                      <tr key={table}>
                        <td><code className={styles.tableCode}>{table}</code></td>
                        <td>{purpose}</td>
                        <td className={styles.schemaFields}>{fields}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={styles.grid2}>
                <div className={styles.miniCard}>
                  <h3><Users size={15} aria-hidden="true" /> Relationships</h3>
                  <p>
                    One user writes many reports. One report has many evidence files and many timeline events. A report
                    points to one facility when it is a known hospital. Evidence carries the report ID and a SHA-256
                    index for reuse checks.
                  </p>
                </div>
                <div className={styles.miniCard}>
                  <h3><ShieldCheck size={15} aria-hidden="true" /> Data minimisation</h3>
                  <p>
                    Phone and Tax ID are stored as hashes plus the last four digits. Plain identity numbers are never
                    saved. Evidence belongs to one report, and public tracking reads only the fields meant to be
                    public.
                  </p>
                </div>
              </div>
            </section>

            {/* ───────────── 09 UI/UX ───────────── */}
            <section id="ui" className={styles.section}>
              <span className={styles.sectionNum}>09 · Mobile UI/UX</span>
              <h2 className={styles.sectionTitle}>Designed for one hand, a small screen and a slow network.</h2>
              <p className={styles.lead}>
                Many reporters will be at a hospital entrance, on a ward, or beside a broken road. The public screens
                use large touch targets, one question per block, a visible progress step and plain words. The desktop
                dashboard uses the same colours, type and cards, so it feels like one product.
              </p>

              <div className={styles.wireGrid}>
                {/* Phone 1 */}
                <figure className={styles.wireFigure}>
                  <div className={styles.phone} aria-hidden="true">
                    <div className={styles.phoneNotch} />
                    <div className={styles.wireKicker}>REPORT · STEP 2 OF 3</div>
                    <div className={styles.wireProgress}><span style={{ width: "66%" }} /></div>
                    <div className={styles.wireHead}>How was your visit?</div>
                    <div className={styles.wireLabel}>Overall rating</div>
                    <div className={styles.wireStars}>
                      <i /><i /><i /><i /><i className={styles.wireStarOff} />
                    </div>
                    <div className={styles.wireLabel}>Staff professionalism</div>
                    <div className={styles.wireStars}>
                      <i /><i /><i /><i className={styles.wireStarOff} /><i className={styles.wireStarOff} />
                    </div>
                    <div className={styles.wireTextBlock}>
                      <span /><span /><span /><span className={styles.wireShort} />
                    </div>
                    <div className={styles.wireTiles}>
                      <div><Plus size={15} /></div>
                      <div><Plus size={15} /></div>
                    </div>
                    <div className={styles.wireBtn}>Review report</div>
                  </div>
                  <figcaption>
                    <strong>Hospital report, step 2</strong>
                    <span>Stars are large tap targets. One topic and one story field. Evidence tiles sit above the next button. The button stays in the thumb zone.</span>
                  </figcaption>
                </figure>

                {/* Phone 2 */}
                <figure className={styles.wireFigure}>
                  <div className={styles.phone} aria-hidden="true">
                    <div className={styles.phoneNotch} />
                    <div className={styles.wireKicker}>TRACK · CP-7K2M9A</div>
                    <div className={styles.wireHead}>Waiting time at Emergency</div>
                    <div className={styles.wirePills}>
                      <span className={styles.wirePillGreen}>In progress</span>
                      <span className={styles.wirePillRed}>Critical</span>
                    </div>
                    <div className={styles.wireTimeline}>
                      <div><i /><div><span /><b className={styles.wireLineLong} /></div></div>
                      <div><i /><div><span /><b className={styles.wireLineLong} /></div></div>
                      <div><i className={styles.wireDotOn} /><div><span /><b className={styles.wireLineMid} /></div></div>
                    </div>
                    <div className={styles.wireSnap}>
                      <div><span /><b /></div>
                      <div><span /><b /></div>
                      <div><span /><b /></div>
                    </div>
                    <div className={styles.wireLock}>Only status and updates are public</div>
                  </div>
                  <figcaption>
                    <strong>Public tracking</strong>
                    <span>Status and priority use colour and words. The timeline is the first thing on the page. Personal details and evidence are never shown.</span>
                  </figcaption>
                </figure>

                {/* Phone 3 */}
                <figure className={styles.wireFigure}>
                  <div className={styles.phone} aria-hidden="true">
                    <div className={styles.phoneNotch} />
                    <div className={styles.wireKicker}>OFFICIAL · PRIORITY QUEUE</div>
                    <div className={styles.wireAlert}>
                      <AlertTriangle size={13} />
                      <span>1 critical report needs action now</span>
                    </div>
                    <div className={styles.wireChips}>
                      <span className={styles.wireChipOn}>Open 12</span>
                      <span>Urgent</span>
                      <span>Hospital</span>
                      <span>Infra</span>
                    </div>
                    <div className={styles.wireQueue}>
                      <div>
                        <b className={styles.wireScoreRed}>92</b>
                        <div><span /><i className={styles.wireLineLong} /><i className={styles.wireLineShort} /></div>
                      </div>
                      <div>
                        <b className={styles.wireScoreRed}>87</b>
                        <div><span /><i className={styles.wireLineMid} /><i className={styles.wireLineShort} /></div>
                      </div>
                      <div>
                        <b className={styles.wireScoreAmber}>80</b>
                        <div><span /><i className={styles.wireLineLong} /><i className={styles.wireLineShort} /></div>
                      </div>
                    </div>
                    <div className={styles.wireTabBar}>
                      <span className={styles.wireTabOn} /><span /><span /><span />
                    </div>
                  </div>
                  <figcaption>
                    <strong>Official queue on a phone</strong>
                    <span>The same queue works on a phone: critical banner first, then tabs, then score and title. The sidebar becomes a slide-out menu below 980px.</span>
                  </figcaption>
                </figure>
              </div>

              <div className={styles.grid2}>
                <div className={styles.card}>
                  <h3 className={styles.cardTitle}>Interface rules</h3>
                  <ul className={styles.checkList}>
                    <li><strong>One job per screen.</strong> Identity, visit details, ratings, review. Nobody faces a wall of fields.</li>
                    <li><strong>Visible progress.</strong> A three-step tracker shows where you are and lets you go back without losing answers.</li>
                    <li><strong>Plain words first.</strong> Short labels, examples inside placeholders, and errors listed at the top with a clear next action.</li>
                    <li><strong>Colour plus text.</strong> Priority and status always carry a word, so colour-blind users get the same meaning.</li>
                    <li><strong>Thumb-friendly sizes.</strong> Inputs and buttons are at least 44px tall. Main actions span the full width on phones.</li>
                    <li><strong>Fast on weak networks.</strong> Local fonts, CSS modules, compressed photos and no heavy client libraries.</li>
                  </ul>
                </div>
                <div className={styles.card}>
                  <h3 className={styles.cardTitle}>Desktop dashboard wireframe</h3>
                  <div className={styles.boardWire} aria-hidden="true">
                    <div className={styles.bwSide}>
                      <span className={styles.bwBrand} />
                      <span /><span className={styles.bwOn} /><span /><span /><span />
                    </div>
                    <div className={styles.bwMain}>
                      <div className={styles.bwTop}><span /><i /><i /></div>
                      <div className={styles.bwKpis}><span /><span /><span /><span /></div>
                      <div className={styles.bwAlert} />
                      <div className={styles.bwCols}>
                        <div className={styles.bwQueue}>
                          <span className={styles.bwBar} /><span /><span /><span /><span />
                        </div>
                        <div className={styles.bwSideCol}>
                          <span className={styles.bwCard} /><span className={styles.bwCard} /><span className={styles.bwCard} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <p className={styles.boardCaption}>
                    Left: dark green rail with queue views. Top: page title and demo chip. Then four summary cards, a
                    critical banner, and two columns: the working queue and live insights. On a case page, story and
                    evidence sit on the left; AI triage, action form and reporter trust sit on the right. Below 1120px
                    the action form moves directly under the AI card, before evidence and timeline.
                  </p>
                </div>
              </div>
            </section>

            {/* ───────────── 10 Dashboard ───────────── */}
            <section id="dashboard" className={styles.section}>
              <span className={styles.sectionNum}>10 · Government dashboard</span>
              <h2 className={styles.sectionTitle}>A triage desk, not a complaint inbox.</h2>
              <p className={styles.lead}>
                The dashboard answers three questions in five seconds: what is on fire, what is due next, and what is
                waiting on us. Every number comes from the same database that the public tracking page reads.
              </p>
              <div className={styles.grid3}>
                {[
                  { icon: AlertTriangle, title: "Critical banner", text: "Shows the highest-scoring critical report with a one-tap link to open it. Appears only when a critical open case exists." },
                  { icon: Gauge, title: "Four summary cards", text: "Open reports, critical and high now, waiting past the first-response target, and resolved count. Each updates after an action." },
                  { icon: FileText, title: "Priority queue", text: "Score, priority, status, kind, reference, title, LGA, asset and deadline for each case. Tabs filter Open, Urgent, Hospital, Infrastructure, Resolved and All. Search covers reference, asset, LGA and category. Sort by priority score or deadline." },
                  { icon: Sparkles, title: "AI triage card", text: "Score ring, priority, category, confidence, tone, urgency, plain-language summary and indicator chips. Duplicate reports link to each other." },
                  { icon: Landmark, title: "Live insights", text: "Reports by LGA, hospital versus infrastructure mix, and the top issue categories. A fast snapshot for a director entering a meeting." },
                  { icon: MessageCircle, title: "Case action and public record", text: "Status, responsible desk, public update and resolution note. The API adds a timeline event and an audit entry, then the public tracking page changes." },
                  { icon: KeyRound, title: "Reporter and trust", text: "Shows verified channel, masked phone and Tax ID, trust score and report count. Only signed-in officials can open this panel." },
                  { icon: MapPin, title: "Evidence gallery", text: "Photos and videos load through an authorised endpoint. Quality labels and file sizes help an officer judge what is usable." },
                  { icon: LockKeyhole, title: "Safe by default", text: "Official pages redirect to /official without a valid session. The API returns 401 or 403 to any direct call without the right role." },
                ].map((item) => (
                  <div key={item.title} className={styles.featureCard}>
                    <span className={styles.featureIcon}><item.icon size={17} aria-hidden="true" /></span>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                ))}
              </div>
              <div className={styles.callout}>
                <LockKeyhole size={17} aria-hidden="true" />
                <p>
                  <strong>Demo access.</strong> Official: <code className={styles.inlineCode}>{DEMO_OFFICIAL.email}</code>{" "}
                  / <code className={styles.inlineCode}>{DEMO_OFFICIAL.password}</code>. Open{" "}
                  <Link href="/official" className={styles.inlineLink}>/official</Link> or go straight to{" "}
                  <Link href="/dashboard" className={styles.inlineLink}>/dashboard</Link> while signed in. All records
                  are clearly labelled sample data.
                </p>
              </div>
            </section>

            {/* ───────────── 11 Roadmap ───────────── */}
            <section id="roadmap" className={styles.section}>
              <span className={styles.sectionNum}>11 · 24–48 hour roadmap</span>
              <h2 className={styles.sectionTitle}>The demo is built. Summit hours go to testing, polish and storytelling.</h2>
              <p className={styles.lead}>
                A hackathon build has to survive a live demo. The core loop is already working locally. The plan below
                separates what is done from how to use the summit hours, then shows the path to a real pilot.
              </p>

              <div className={styles.roadmap}>
                <div className={styles.phaseCard}>
                  <div className={styles.phaseHead}>
                    <span className={styles.phaseBadge}>Done</span>
                    <span className={styles.phaseTime}>Core build</span>
                  </div>
                  <h3>Foundation and working loop</h3>
                  <ul>
                    <li>Next.js app, SQLite schema, seed data: 15 reports, 6 LGAs, 6 users, sample evidence.</li>
                    <li>Auth: simulated phone OTP, simulated Tax ID check, official login, sessions, rate limits.</li>
                    <li>Triage engine, evidence validation, report submission and update APIs.</li>
                    <li>Hospital and infrastructure forms, success screens, public tracking, official dashboard and case detail.</li>
                    <li>This blueprint and the README.</li>
                  </ul>
                </div>
                <div className={styles.phaseCard}>
                  <div className={styles.phaseHead}>
                    <span className={styles.phaseBadge}>Summit</span>
                    <span className={styles.phaseTime}>Day 1 · 0–8 hours</span>
                  </div>
                  <h3>Test the demo like a stranger</h3>
                  <ul>
                    <li>Run the full hospital flow and infrastructure flow on a phone, on mobile data.</li>
                    <li>Reset the database before judging. Confirm seed data and tracking codes.</li>
                    <li>Test every official status: assigned, in progress, needs info, resolved, closed, reopen.</li>
                    <li>Check public tracking after each update and confirm no private data appears.</li>
                    <li>Fix wording, spacing and any error states found.</li>
                  </ul>
                </div>
                <div className={styles.phaseCard}>
                  <div className={styles.phaseHead}>
                    <span className={styles.phaseBadge}>Summit</span>
                    <span className={styles.phaseTime}>Day 2 · 8–20 hours</span>
                  </div>
                  <h3>Polish and prepare the pitch</h3>
                  <ul>
                    <li>Record a 90-second screen capture as backup in case the venue network fails.</li>
                    <li>Prepare three demo reports: one hospital emergency, one wrong category, one duplicate.</li>
                    <li>Prepare one fake report to show how the flag works without auto-rejection.</li>
                    <li>Practise the five-minute story: problem, live demo, trust model, roadmap.</li>
                  </ul>
                </div>
                <div className={styles.phaseCard}>
                  <div className={styles.phaseHead}>
                    <span className={styles.phaseBadge}>Summit</span>
                    <span className={styles.phaseTime}>Day 2 · 20–28 hours</span>
                  </div>
                  <h3>Deploy and present</h3>
                  <ul>
                    <li>Deploy the build to a public Node host. Use a fresh AUTH_SECRET and a persistent disk for SQLite.</li>
                    <li>Smoke-test the public URL: landing, tracking, both forms, official login, dashboard.</li>
                    <li>Show sample tracking codes in the pitch. Show the audit log entry after an official action.</li>
                    <li>Collect judge and officer questions for the pilot plan.</li>
                  </ul>
                </div>
              </div>

              <h3 className={styles.subhead}>If we get a pilot after the summit</h3>
              <div className={styles.grid3}>
                <div className={styles.card}>
                  <span className={styles.cardKicker}>30 days</span>
                  <h3 className={styles.cardTitle}>One hospital, one ministry</h3>
                  <p className={styles.cardBody}>Sign a simple data and privacy agreement with the hospital management team and one ministry. Agree response targets and which desk receives each category. Replace the demo official with named accounts.</p>
                </div>
                <div className={styles.card}>
                  <span className={styles.cardKicker}>60 days</span>
                  <h3 className={styles.cardTitle}>Real pipes, closed pilot</h3>
                  <p className={styles.cardBody}>Connect an SMS gateway and the KW-IRS TIN verification sandbox. Move evidence to encrypted object storage. Invite about 50 patients and 50 tax-verified volunteers to test. Publish a monthly response summary.</p>
                </div>
                <div className={styles.card}>
                  <span className={styles.cardKicker}>90 days</span>
                  <h3 className={styles.cardTitle}>Independent review, then scale</h3>
                  <p className={styles.cardBody}>Add an independent reviewer for disputes and appeals. Publish scorecards per hospital and ministry. Extend the infrastructure track to all 16 LGAs and add Yoruba, Hausa and Pidgin support.</p>
                </div>
              </div>
            </section>

            {/* ───────────── 12 Security ───────────── */}
            <section id="security" className={styles.section}>
              <span className={styles.sectionNum}>12 · Security &amp; privacy</span>
              <h2 className={styles.sectionTitle}>Collect less. Protect what you keep. Show only what is fair.</h2>
              <p className={styles.lead}>
                People reporting on a hospital or a contractor may be vulnerable. The design assumes that the reporter
                needs protection, the evidence is sensitive and the official record must be tamper-evident.
              </p>
              <div className={styles.grid2}>
                <div className={styles.card}>
                  <div className={styles.cardHead}>
                    <span className={styles.cardIcon}><ShieldCheck size={16} aria-hidden="true" /></span>
                    <div>
                      <h3>Security controls in the prototype</h3>
                      <p>What is already enforced in code.</p>
                    </div>
                  </div>
                  <ul className={styles.checkList}>
                    <li><strong>Hashed secrets.</strong> Phone numbers and Tax IDs are stored as hashes plus last four digits. OTP codes and session tokens are stored hashed. Official passwords use scrypt.</li>
                    <li><strong>Server-side sessions.</strong> The session token lives in an HTTP-only, SameSite=Lax cookie. Logout deletes the session row and clears the cookie.</li>
                    <li><strong>Authorisation on every call.</strong> Report submission needs a signed-in reporter. Infrastructure needs a verified Tax ID. Updates need an official role.</li>
                    <li><strong>Evidence access.</strong> Files are served through an authorised endpoint, not a public folder. Only the reporter and signed-in officials can retrieve them.</li>
                    <li><strong>Upload validation.</strong> MIME allowlist, file signature check, per-file and total size limits, and a maximum of three files per report.</li>
                    <li><strong>Abuse limits.</strong> Sliding-window rate limits on OTP requests, OTP checks and submissions. OTP codes expire and lock after five wrong tries.</li>
                    <li><strong>Headers and hygiene.</strong> Security headers in next.config (frame denial, content type, referrer policy). No third-party analytics or trackers.</li>
                    <li><strong>Audit trail.</strong> Sign-ins, report creation and every official update write an audit row with actor, action, entity and time.</li>
                  </ul>
                </div>
                <div className={`${styles.card} ${styles.cardQuiet}`}>
                  <div className={styles.cardHead}>
                    <span className={`${styles.cardIcon} ${styles.cardIconQuiet}`}><LockKeyhole size={16} aria-hidden="true" /></span>
                    <div>
                      <h3>Privacy by design</h3>
                      <p>Aligned with the Nigeria Data Protection Act 2023.</p>
                    </div>
                  </div>
                  <ul className={styles.plusList}>
                    <li><strong>Data minimisation.</strong> The form asks for what a case needs: phone, optional TIN, facility, LGA, date, story and evidence. No home address, age, gender or tribe is requested.</li>
                    <li><strong>No names of individual staff.</strong> Reports are about a service and a department. The form asks for the unit, not the worker.</li>
                    <li><strong>Purpose limit.</strong> Identity is used to verify the reporter and prevent abuse. It is shown to officials handling the case, not to the public.</li>
                    <li><strong>Public redaction.</strong> Public tracking is built from a separate query that returns only public fields. Full story, evidence and identity are not sent to the browser at all.</li>
                    <li><strong>Honest demo data.</strong> Seeded records use fake names, fake TINs and generated illustrations marked “Sample illustration”. No real patient data is used.</li>
                    <li><strong>Production duties.</strong> Before a real launch: consent notice, DPIA, named data protection officer, retention schedule, subject access and correction process, breach response plan and processor agreements.</li>
                  </ul>
                </div>
              </div>

              <h3 className={styles.subhead}>Before any real deployment</h3>
              <div className={styles.neverGrid}>
                {[
                  "Replace simulated OTP and Tax ID checks with contracted, audited services.",
                  "Encrypt the database, backups and evidence at rest. Rotate keys and secrets.",
                  "Publish a retention rule: for example, evidence kept 12–24 months, then deleted.",
                  "Give reporters a way to correct, update or withdraw a report and to appeal a flag.",
                  "Set role-based access limits for officials, with access reviews every quarter.",
                  "Run a lightweight DPIA and an independent security test before going live.",
                ].map((line) => (
                  <div key={line} className={styles.neverItem}>
                    <span><KeyRound size={14} aria-hidden="true" /></span>
                    <p>{line}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* ───────────── 13 Limits ───────────── */}
            <section id="limits" className={styles.section}>
              <span className={styles.sectionNum}>13 · Prototype limits</span>
              <h2 className={styles.sectionTitle}>What this demo does not do yet.</h2>
              <p className={styles.lead}>
                Judges and officials deserve a straight answer about the edges of the build. These limits are also
                shown on the dashboard and in the footer.
              </p>
              <div className={styles.grid2}>
                <div className={styles.card}>
                  <h3 className={styles.cardTitle}>Stated limits</h3>
                  <ul className={styles.plainList}>
                    <li><strong>Identity is simulated.</strong> The Tax ID registry has three fake records and is not connected to KW-IRS. Anyone who enters one of those fake TINs with the matching full name signs in as that identity. A real registry would bind the TIN to the taxpayer with a live KW-IRS / NRS check.</li>
                    <li><strong>All report data is sample data.</strong> The 15 seeded reports are fictional and labelled as samples. They are not real complaints or real patients.</li>
                    <li><strong>This is not an official portal.</strong> It has no connection to the Kwara State Government, the hospital or any ministry.</li>
                    <li><strong>The AI is a rules engine.</strong> It works best on clear English. It cannot understand Yoruba, Hausa or Pidgin well, and it can miss sarcasm. Image checks measure light and sharpness, not what is in the photo.</li>
                    <li><strong>Single-process assumptions.</strong> SQLite and in-memory rate limits suit one server. Running several servers needs PostgreSQL and Redis.</li>
                    <li><strong>No outbound messaging.</strong> Reporters are not sent SMS or email alerts. They follow updates with their tracking code.</li>
                  </ul>
                </div>
                <div className={`${styles.card} ${styles.cardQuiet}`}>
                  <h3 className={styles.cardTitle}>The shortest path to production</h3>
                  <ol className={styles.numberList}>
                    <li><strong>Partners first.</strong> Agree a pilot with the hospital management team and one ministry. Name the desks and response targets.</li>
                    <li><strong>Real identity.</strong> Connect an SMS gateway and the KW-IRS TIN sandbox. Keep the same verification screen and API shape.</li>
                    <li><strong>Safe storage.</strong> Move evidence to encrypted object storage with signed URLs and malware scanning. Move the database to PostgreSQL.</li>
                    <li><strong>Better AI.</strong> Add a multilingual model, embeddings for duplicate clusters and image checks for visible damage.</li>
                    <li><strong>Governance.</strong> Publish the privacy notice, retention rule, appeal route and quarterly response scorecard.</li>
                  </ol>
                </div>
              </div>
            </section>

            {/* ───────────── 14 Sources ───────────── */}
            <section id="sources" className={styles.section}>
              <span className={styles.sectionNum}>14 · Sources &amp; context</span>
              <h2 className={styles.sectionTitle}>Built around a real moment in Kwara.</h2>
              <p className={styles.lead}>
                The hospital spotlight uses public reporting about the Senator Oluremi Tinubu Hospital: 114 beds in GRA
                Ilorin, commissioned on Saturday 12 December 2026 by Vice President Kashim Shettima, with MRI, CT,
                mammography and digital X-ray equipment. Facts come from the public sources below. Verify them before
                any official use.
              </p>
              <div className={styles.sourceGrid}>
                <a href="https://von.gov.ng/vp-shettima-commissions-114-bed-hospital-in-ilorin/" target="_blank" rel="noreferrer noopener" className={styles.sourceCard}>
                  <span>Voice of Nigeria</span>
                  <strong>VP Shettima commissions 114-bed hospital in Ilorin <ArrowUpRight size={14} aria-hidden="true" /></strong>
                </a>
                <a href="https://www.tvcnews.tv/shettima-commissions-senator-oluremi-tinubu-hospital-in-kwara/" target="_blank" rel="noreferrer noopener" className={styles.sourceCard}>
                  <span>TVC News</span>
                  <strong>Shettima commissions Senator Oluremi Tinubu Hospital in Kwara <ArrowUpRight size={14} aria-hidden="true" /></strong>
                </a>
                <a href="https://punchng.com/2027-shettima-woos-kwara-voters-with-n883bn-road-deals" target="_blank" rel="noreferrer noopener" className={styles.sourceCard}>
                  <span>Punch</span>
                  <strong>Hospital equipment: MRI, CT and digital X-ray <ArrowUpRight size={14} aria-hidden="true" /></strong>
                </a>
                <a href="https://irs.kw.gov.ng/my-tax-and-i-on-tin-krin-and-revenue-management-system-of-kw-irs" target="_blank" rel="noreferrer noopener" className={styles.sourceCard}>
                  <span>Kwara State Internal Revenue Service</span>
                  <strong>Taxpayer ID (TIN) explainer: 10-digit format <ArrowUpRight size={14} aria-hidden="true" /></strong>
                </a>
                <a href="https://join.kwara.ai/hackathon" target="_blank" rel="noreferrer noopener" className={styles.sourceCard}>
                  <span>Kwara AI Summit 2.0</span>
                  <strong>AI Hackathon, 18–19 December 2026, Ilorin Innovation Hub <ArrowUpRight size={14} aria-hidden="true" /></strong>
                </a>
              </div>

              <div className={styles.demoBox}>
                <div>
                  <span className={styles.demoKicker}>Try the prototype</span>
                  <h3>Open a sample, or send your own report.</h3>
                  <p>
                    Sample tracking codes: <code className={styles.inlineCode}>CP-7K2M9A</code> (urgent hospital),{" "}
                    <code className={styles.inlineCode}>CP-3Q7V1N</code> (infrastructure),{" "}
                    <code className={styles.inlineCode}>CP-9D3N6V</code> (resolved hospital). Demo Tax ID: Amina Yusuf,{" "}
                    <code className={styles.inlineCode}>2045187301</code>, phone <code className={styles.inlineCode}>08030001234</code>.
                  </p>
                </div>
                <div className={styles.demoActions}>
                  <Link href="/track" className="btn btnPrimary btnSm">Track a report</Link>
                  <Link href="/official" className="btn btnGhost btnSm">Official login</Link>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
