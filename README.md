# CivicPulse AI

A credible, AI-assisted feedback loop between people who use Kwara public services and the officials who run them. Built as a working prototype for the **Kwara AI Summit 2.0 AI Hackathon** (18–19 December 2026, Ilorin Innovation Hub, Govern track).

- **Hospital track:** patients, visitors and caregivers report care, staff professionalism, cleanliness, waiting time and facility conditions. Starts with the newly commissioned Senator Oluremi Tinubu Hospital, Ilorin.
- **Infrastructure track:** Tax-ID-verified citizens report roads, drainage, water, streetlights, schools, health facilities, public buildings and waste sites, with evidence and public tracking.
- **Government track:** officials sign in to a priority queue, review evidence, act and post public updates that reporters can see.

> **Prototype notice.** AI triage runs locally. SMS and Tax ID checks are simulated. All dashboard records are sample data. CivicPulse AI is an independent hackathon project, not an official government portal.

The full solution design (architecture, features, AI, user flows, verification, stack, schema, mobile UI/UX, dashboard, roadmap, security and privacy) is in the app at **`/blueprint`**.

---

## Quick start

Requirements: Node.js 20 or newer (tested on Node 24) and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

For a production build:

```bash
npm run build
npm run start
```

The SQLite database is created and seeded automatically on first use at `data/civicpulse.db`. On Vercel it is created in the temp folder instead (see [Deploying on Vercel](#deploying-on-vercel)). No API key or cloud account is needed.

Reset the demo data at any time:

```bash
npm run db:reset   # deletes the local database files
npm run dev        # or npm run start; the app re-seeds on the next start
```

### Optional configuration

Copy `.env.example` to `.env.local` only if you need to change defaults:

| Variable | Purpose |
| --- | --- |
| `AUTH_SECRET` | Secret used to key phone, Tax ID and OTP hashes. A demo default is used when unset. Set a long random value in production. |
| `DATABASE_PATH` | Absolute path for the SQLite file. Defaults to `./data/civicpulse.db` locally, or `civicpulse.db` in the temp folder on Vercel when the project folder is read-only. |
| `CIVICPULSE_SECURE_COOKIES` | Set to `1` only when the site is served over HTTPS. |

---

## Deploying on Vercel

The live prototype is at **https://civilpulse-zeta.vercel.app/**. Vercel deploys the app from the GitHub `main` branch.

- **Temp database.** Vercel has a read-only project folder, so the app cannot write to `data/`. In `src/lib/db.ts`, the app tries the local `data` folder first and falls back to the host's temp folder (`/tmp/civicpulse.db`) when that folder is read-only, or when `VERCEL` is set.
- **The demo database can reset.** The temp folder is not permanent. New reports, new accounts and official updates can be lost when a server instance restarts or a new deploy goes out. The sample data is seeded again on first use, so the home page, sample tracking codes and demo login keep working.
- **One database per server instance.** Each running instance has its own temp database, so a change made on one instance may not show on another.
- **For data that must last,** deploy to a host with a persistent disk and set `DATABASE_PATH` to a file on that disk, or move the data to a hosted database.
- **Production secret.** Set a long random `AUTH_SECRET` in the Vercel project settings (Environment Variables), then redeploy.

---

## Demo guide

### Official dashboard

1. Open `/official`. The demo account is pre-filled; click **Sign in to dashboard**.
2. Email: `official@kwara.gov.ng` · Password: `CivicPulse2026!`
3. Use the tabs (Open, Critical & high, Hospitals, Infrastructure, Resolved, All reports), search, or sort.
4. Open any case, change status / desk / public update, and save. The public tracking page updates at once.

### Reporter sign-in (Tax ID only)

Only Kwara citizens with a verified Tax Identification Number (TIN) can send a report. The TIN is the unique identity of the reporter. Both forms use the same sign-in:

1. Open `/report/hospital` or `/report/infrastructure`.
2. Enter the 10-digit Tax ID and the full name on the tax record, or tap **Use this identity** on a demo identity.
3. Tap **Verify Tax ID and continue**. The form opens. No phone number or OTP is needed.

| Full name | Tax ID (TIN) | LGA |
| --- | --- | --- |
| Amina Yusuf | `2045187301` | Ilorin West |
| Tunde Balogun | `3084729156` | Offa |
| Fatima Saliu | `4410298765` | Ilorin East |

These are fake test records in a simulated registry. No live KW-IRS or NRS record is checked. The name must match the Tax ID exactly.

### Hospital reporter

1. Sign in with a demo Tax ID (see above), then open `/report/hospital`.
2. Complete the 3 steps: visit details → ratings, story and optional evidence → review and send.
3. The success screen shows the tracking code, AI priority band, suggested desk and response target.

### Infrastructure reporter

1. Sign in with a demo Tax ID (see above), then open `/report/infrastructure`.
2. Complete the 3 steps: asset and location → issue and story → review and send.

### Sample tracking codes

Open `/track` and enter a code, or use a sample button:

| Code | What it shows |
| --- | --- |
| `CP-7K2M9A` | Hospital, critical, in progress |
| `CP-3Q7V1N` | Infrastructure, critical, flagged as a possible duplicate |
| `CP-9D3N6V` | Resolved hospital report |

Public tracking shows status, priority band, category, desk, dates, timeline events and official responses. It never shows the reporter's name, phone, evidence or full story.

---

## What works in the prototype

- **Verified entry.** Every reporter signs in with a Kwara Tax ID: a simulated check of the 10-digit TIN plus the exact full name on the tax record. No phone step. The TIN is the unique identity of the reporter. Separate official login with a hashed password.
- **Hospital report form.** Senator Oluremi Tinubu Hospital pre-selected or another public hospital; department, reporter type, visit date; overall rating, four ratings, recommendation, main concern, story, consent.
- **Infrastructure report form.** 9 asset types, all 16 Kwara LGAs, location detail, severity, date observed, issue category, story, consent.
- **Evidence uploads.** Up to 3 photos or short videos; 5 MB per file and 9 MB total; JPEG, PNG, WebP, MP4, WebM, QuickTime; browser-side resize to max 1280px JPEG; SHA-256 and dHash fingerprints; brightness and sharpness quality check; reuse detection across reports.
- **Local AI triage.** Topic classification, tone, urgency, spam risk, duplicate detection, priority score 5–98, priority band, first-response target, suggested desk, plain-language summary and explainable indicator chips.
- **Public tracking.** `CP-XXXXXX` code, status, deadline timer, responsible desk, timeline, official responses and resolution note, from a public-only query.
- **Official dashboard.** Summary cards, critical alert banner, priority queue, filter tabs, search, sort, LGA chart, hospital/infrastructure mix, category counts.
- **Case detail and action.** Full story, ratings or asset facts, evidence gallery, AI triage card, public timeline, reporter trust card, and an action form for status, responsible desk, public update and resolution note.
- **Accountability.** Every status update writes a public timeline event and an internal audit row.

Not in the demo: live government integrations, real SMS, payments, email alerts, and public naming of individual staff.

---

## How the AI triage works

The engine is `civicpulse-triage-v1 (local)` in `src/lib/ai.ts`. It is deterministic, explainable and needs no internet connection.

| Priority | Score | First-response target |
| --- | --- | --- |
| Critical | 82–98 | 4 hours |
| High | 62–81 | 24 hours |
| Medium | 45–61 | 72 hours |
| Low | 5–44 | 7 days |

- **Duplicate check:** compares same-track reports from the last 30 days. Both accounts need at least 6 meaningful words, at least 4 shared words, and similarity of 0.45 or more (Jaccard + containment + same-asset bonus). The top two matches are linked and the score drops 12. A match is a flag, never a rejection.
- **Reused evidence:** a file whose SHA-256 or dHash appears on another report is flagged and the score drops 12.
- **Spam signals:** phone numbers or links in the story, spam terms, ≥60% capital letters, repeated characters, threat language. A spam score of 0.5 or more flags the report and drops 28 points. Flagged reports stay in the queue for human review.
- **Safety floors:** infrastructure emergency ≥ 83, infrastructure major ≥ 64, hospital urgency 4–5 ≥ 84. Final score is clamped to 5–98.
- **AI never decides:** it does not reject reports, close cases or judge staff. An official must act.

---

## Tech stack

- **Next.js 16.5** App Router, **React 19.3**, **TypeScript 5.9**
- **SQLite** via `better-sqlite3`, auto-created and seeded
- Custom CSS Modules, local fonts (Manrope, Newsreader), `lucide-react` icons
- Node `crypto` for hashes, HMAC and scrypt password hashing
- No paid services, no external API keys

```
src/
  app/
    page.tsx                 Landing page
    report/hospital/         Hospital report page
    report/infrastructure/   Infrastructure report page
    track/, track/[ref]/     Public tracking lookup and view
    official/                Official login
    dashboard/               Official queue, case detail
    blueprint/               Full solution blueprint
    api/                     Auth, reports, evidence, tracking endpoints
  components/                Forms, verification cards, uploader, headers, footer
  lib/
    ai.ts                    Local triage engine
    auth.ts                  Sessions, cookies, role checks
    crypto.ts                Keyed hashes, OTP, session tokens, scrypt
    db.ts                    Schema and connection
    seed.ts                  Sample data and generated evidence illustrations
    evidence.ts              Server-side upload validation and hashing
    queries.ts               Public, tracking, dashboard and detail queries
    labels.ts                LGAs, categories, statuses, desks, SLAs
    rate-limit.ts            In-memory sliding window limits
scripts/reset-db.mjs         Delete the local database files
data/civicpulse.db           Created on first run (not committed)
```

---

## Security and privacy notes

- Phone numbers and Tax IDs are stored as keyed hashes plus the last four digits. OTP codes and session tokens are stored hashed. Official passwords use scrypt.
- Sessions use an HTTP-only, SameSite=Lax cookie. Logout deletes the session row.
- Every report endpoint checks the session and a verified Tax ID; every update endpoint checks the official role.
- Evidence is served only through `/api/evidence/[id]` to the reporter or a signed-in official. It is not in a public folder.
- Uploads are checked for MIME allowlist, file signature, size limits and count.
- OTP requests, OTP checks, Tax ID checks and submissions are rate limited.
- Report creation and official updates write audit rows. Public tracking uses a separate query with public fields only.
- No third-party analytics or trackers. Security headers are set in `next.config.ts`.

Before any real deployment: connect a real SMS gateway and the KW-IRS verification service, move evidence to encrypted object storage, encrypt and back up the database, complete a NDPA 2023 data protection impact assessment, publish a retention and appeal policy, and add single sign-on and roles for ministries.

---

## Prototype limits

- Identity checks are simulated: the Tax ID registry has only three fake records. In the demo, anyone who enters one of those three fake Tax IDs with the matching full name signs in as that identity. No live KW-IRS or NRS check is done. A real registry would bind the TIN to the taxpayer with a real check.
- All seeded reports, names and TINs are test data.
- The AI is a rules engine built for clear English. It cannot judge what is inside a photo; image checks only measure light and sharpness.
- SQLite and in-memory rate limits assume one server process. On Vercel, the database lives in the temp folder, so demo data can reset when the server restarts (see [Deploying on Vercel](#deploying-on-vercel)).
- No outbound SMS or email notifications are sent.

---

## AI agents and tools used

This project was built for the Kwara AI Summit 2.0 hackathon with an AI coding agent. The notes below record what the agent was asked to do and how its work was checked.

- **Coding agent:** Freebuff (Buffy) inside the desktop workspace built and changed the code files in `src/`, `scripts/` and the config. Edit this list if you also used Cline, OpenRouter models or another agent on the same project.
- **How the agent was directed:** small, one-feature requests; plan first, then edit; run `npm run typecheck` and `npm run build` after each change. Changes were reviewed before they were kept.
- **How the work was checked:** TypeScript typecheck and production build pass; the demo flows (hospital report, infrastructure report, public tracking, official dashboard) were tested by hand, including the sample tracking codes in the Demo guide.
- **No secrets in code:** no API keys, passwords or personal data are in the repository. Demo accounts and fake TINs are test data.

## Open-source code and assets

No third-party source code was copied into this project. It uses these open-source packages and fonts:

| Package or asset | Licence |
| --- | --- |
| Next.js, React, React DOM | MIT |
| better-sqlite3 | MIT |
| lucide-react (icons) | ISC |
| TypeScript, @types/* | Apache-2.0 / MIT |
| Manrope font | SIL Open Font License 1.1 |
| Newsreader font | SIL Open Font License 1.1 |

## Sources and context

- Voice of Nigeria — [VP Shettima commissions 114-bed hospital in Ilorin](https://von.gov.ng/vp-shettima-commissions-114-bed-hospital-in-ilorin/)
- TVC News — [Shettima commissions Senator Oluremi Tinubu Hospital in Kwara](https://www.tvcnews.tv/shettima-commissions-senator-oluremi-tinubu-hospital-in-kwara/)
- Punch — [MRI, CT and X-ray equipment](https://punchng.com/2027-shettima-woos-kwara-voters-with-n883bn-road-deals)
- KW-IRS — [TIN explainer (10 digits)](https://irs.kw.gov.ng/my-tax-and-i-on-tin-krin-and-revenue-management-system-of-kw-irs)
- Kwara AI Summit 2.0 — [AI Hackathon](https://join.kwara.ai/hackathon)

Facts from public reporting are used for context only. Verify them before official use.
