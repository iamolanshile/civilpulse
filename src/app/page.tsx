import type { CSSProperties } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  HeartPulse,
  Info,
  Landmark,
  MapPin,
  MessageSquareText,
  ScanSearch,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import {
  getHospitalPulse,
  getPublicSnapshot,
  getRecentResolved,
  getReportDetail,
  listDashboardReports,
} from "@/lib/queries";
import { formatDate, round1, timeAgo } from "@/lib/format";
import { departmentForCategory, PRIORITY_LABELS, STATUS_LABELS } from "@/lib/labels";
import type { AiIndicator } from "@/lib/types";
import styles from "./landing.module.css";

export const dynamic = "force-dynamic";

const HOSPITAL_SLUG = "senator-oluremi-tinubu-hospital";

const TRUST_ITEMS = [
  {
    icon: ShieldCheck,
    title: "Verified identity",
    text: "Every reporter signs in with a Kwara Tax ID: the 10-digit TIN plus the full name on the tax record. The TIN identifies who reported.",
  },
  {
    icon: Camera,
    title: "Evidence, not rumours",
    text: "Photos and short clips are checked for format, quality and reuse before they reach a desk.",
  },
  {
    icon: BrainCircuit,
    title: "AI that explains itself",
    text: "Every score comes with visible reasons: urgency, low ratings, duplicate text, verification and evidence.",
  },
  {
    icon: ClipboardCheck,
    title: "A closed loop",
    text: "A tracking code shows each step in public — from receipt and assignment to resolution.",
  },
];

const STEPS = [
  {
    number: "01",
    icon: ShieldCheck,
    title: "Verify",
    text: "Reporters sign in with their Kwara Tax ID: the 10-digit TIN and full name. Only citizens with a verified TIN can report hospital care or infrastructure. Prototype checks are simulated.",
    tags: ["Tax ID", "Full name"],
  },
  {
    number: "02",
    icon: MessageSquareText,
    title: "Tell the story",
    text: "Choose the hospital or asset, rate what matters, describe what happened, and add a photo or short clip if you have one.",
    tags: ["About 2 minutes", "Photo or video"],
  },
  {
    number: "03",
    icon: BrainCircuit,
    title: "AI triage",
    text: "The local engine sorts the issue, checks evidence quality and repeats, screens for spam, scores priority and suggests the right government desk.",
    tags: ["Priority score", "Duplicate check"],
  },
  {
    number: "04",
    icon: ClipboardCheck,
    title: "Act & track",
    text: "Officials acknowledge, assign and update the report. The reporter follows the same record on a public timeline. Name, phone and evidence stay private.",
    tags: ["Public timeline", "SLA clock"],
  },
];

const AI_POINTS = [
  {
    icon: ScanSearch,
    title: "Categorise & summarise",
    text: "Finds the real issue even when the chosen topic and the story differ.",
  },
  {
    icon: ClipboardCheck,
    title: "Spot repeats",
    text: "Compares text and reused files with recent reports from the same place.",
  },
  {
    icon: ShieldCheck,
    title: "Screen for spam",
    text: "Flags contact-sharing, promotional patterns, threats and very thin accounts.",
  },
  {
    icon: Camera,
    title: "Check evidence",
    text: "Measures image brightness and sharpness, hashes each file, and checks the real file type on the server.",
  },
  {
    icon: BrainCircuit,
    title: "Score priority",
    text: "Combines ratings, urgency, verification and evidence into a 0–100 score with reasons a person can check.",
  },
];

const GOV_POINTS = [
  {
    title: "One priority queue",
    text: "Every report is ordered by the AI score, with the reasons visible next to it.",
  },
  {
    title: "An SLA clock on every item",
    text: "Critical reports aim for a 4-hour first response. Routine items get up to 7 days.",
  },
  {
    title: "Assign, update, resolve",
    text: "Each official update becomes a public timeline event. No hidden spreadsheets.",
  },
  {
    title: "Trust without over-exposure",
    text: "Officials see the verification level and masked phone digits. The public never sees the reporter or evidence.",
  },
];

const FALLBACK_INDICATORS: AiIndicator[] = [
  { label: "Phone verified", tone: "good" },
  { label: "Image check passed (1)", tone: "good" },
  { label: "Urgent language detected", tone: "warn" },
  { label: "No duplicate found", tone: "neutral" },
];

function barTone(value: number | null): "high" | "mid" | "low" {
  if (value == null) return "low";
  if (value >= 4) return "high";
  if (value >= 3) return "mid";
  return "low";
}

export default function HomePage() {
  const snapshot = getPublicSnapshot();
  const pulse = getHospitalPulse(HOSPITAL_SLUG);
  const resolved = getRecentResolved(3);
  const reports = listDashboardReports();
  const queue = reports.slice(0, 4);

  const exampleRow = reports.find((r) => r.ref === "CP-7K2M9A");
  const exampleDetail = exampleRow ? getReportDetail(exampleRow.id) : null;
  const example = {
    ref: exampleDetail?.ref ?? "CP-7K2M9A",
    priority: exampleDetail?.priority ?? "critical",
    score: exampleDetail?.priorityScore ?? 92,
    categoryLabel: exampleDetail?.aiCategoryLabel ?? "Quality of care",
    department: exampleDetail?.department ?? "Emergency unit",
    assetName: exampleDetail?.assetName ?? "Senator Oluremi Tinubu Hospital",
    summary:
      exampleDetail?.aiSummary ??
      "Caregiver report at Senator Oluremi Tinubu Hospital about quality of care. Overall rating: 2/5. Weakest scores: waiting time (1/5) and facility condition (2/5). 1 evidence file attached.",
    indicators: (exampleDetail?.aiIndicators.slice(0, 4) ?? FALLBACK_INDICATORS).filter(
      (i) => !/duplicate/i.test(i.label),
    ),
    suggestedDesk: departmentForCategory("hospital", exampleDetail?.aiCategory ?? "clinical_care"),
  };

  const dimensions = [
    { label: "Staff professionalism", value: pulse.dimensions.professionalism },
    { label: "Cleanliness", value: pulse.dimensions.cleanliness },
    { label: "Waiting time", value: pulse.dimensions.waitingTime },
    { label: "Facility condition", value: pulse.dimensions.facilityCondition },
  ];

  return (
    <>
      <SiteHeader />
      <main id="main" className={styles.main}>
        {/* ───────────── Hero ───────────── */}
        <section className={styles.hero}>
          <div className={`container ${styles.heroGrid}`}>
            <div className={styles.heroCopy}>
              <span className={styles.heroBadge}>
                <Sparkles size={14} aria-hidden="true" /> Built for Kwara · Govern track
              </span>
              <h1 className={styles.heroTitle}>
                Public services work better when the public is <span className={styles.heroAccent}>heard.</span>
              </h1>
              <p className={styles.heroLead}>
                Report hospital care or government infrastructure in minutes. CivicPulse AI checks who is speaking,
                sorts what matters with AI, and shows you when officials act.
              </p>
              <div className={styles.heroActions}>
                <Link href="/report/hospital" className="btn btnPrimary btnLg">
                  Report a hospital experience <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
                <Link href="/report/infrastructure" className="btn btnGhost btnLg">
                  <Landmark size={17} aria-hidden="true" /> Report infrastructure
                </Link>
              </div>
              <div className={styles.heroMicro}>
                <span><CheckCircle2 size={14} aria-hidden="true" /> Verified Kwara Tax ID required</span>
                <span><CheckCircle2 size={14} aria-hidden="true" /> Takes about 2 minutes</span>
              </div>
              <div className={styles.heroStats} aria-label="Prototype snapshot from sample data">
                <div className={styles.heroStat}>
                  <strong>{snapshot.total}</strong>
                  <span>sample reports</span>
                </div>
                <div className={styles.heroStat}>
                  <strong>{snapshot.lgas}</strong>
                  <span>LGAs represented</span>
                </div>
                <div className={styles.heroStat}>
                  <strong>{snapshot.resolved}</strong>
                  <span>resolved in the demo</span>
                </div>
              </div>
              <p className={styles.heroStatsNote}>Prototype snapshot · sample data, not live government figures</p>
            </div>

            <div className={styles.heroVisual} aria-label="Sample hospital pulse card">
              <div className={styles.stage}>
                <div className={styles.stageGlow} aria-hidden="true" />
                <div className={styles.pulseCard}>
                  <div className={styles.pulseHead}>
                    <div>
                      <span className="chip">
                        <span className={`dot dotLive`} aria-hidden="true" /> Hospital pulse · demo data
                      </span>
                      <h2 className={styles.pulseTitle}>Senator Oluremi Tinubu Hospital</h2>
                      <p className={styles.pulseMeta}>
                        <MapPin size={13} aria-hidden="true" /> GRA, Ilorin · 114 beds
                      </p>
                    </div>
                    <div className={styles.scoreBig} aria-label={`Average rating ${pulse.avgOverall ?? 0} out of 5`}>
                      <strong>{pulse.avgOverall?.toFixed(1) ?? "—"}</strong>
                      <small>/ 5</small>
                    </div>
                  </div>
                  <div className={styles.bars}>
                    {dimensions.map((dim) => (
                      <div key={dim.label} className={styles.barRow}>
                        <span className={styles.barLabel}>{dim.label}</span>
                        <span className={styles.barValue}>{dim.value?.toFixed(1) ?? "—"}</span>
                        <div className={styles.barTrack}>
                          <div
                            className={`${styles.barFill} ${styles[`barFill_${barTone(dim.value)}`]}`}
                            style={{ width: `${dim.value != null ? Math.round((dim.value / 5) * 100) : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={styles.pulseFoot}>
                    <span><MessageSquareText size={15} aria-hidden="true" /> {pulse.reportCount} sample reports</span>
                    <span><CheckCircle2 size={15} aria-hidden="true" /> {pulse.resolved} resolved</span>
                    <span><Clock size={15} aria-hidden="true" /> {pulse.open} open</span>
                  </div>
                </div>

                <div className={styles.aiFloat}>
                  <div className={styles.aiFloatTop}>
                    <span className={styles.aiFloatIcon}><Sparkles size={13} aria-hidden="true" /></span>
                    <span>AI triage</span>
                    <span className="pill" data-priority="critical">Critical</span>
                  </div>
                  <div className={styles.aiFloatScore}>
                    <strong>92</strong>
                    <span>/ 100 priority score</span>
                  </div>
                  <p>Emergency care · staff shortage &amp; equipment flags</p>
                </div>

                <div className={styles.verifyFloat}>
                  <span className={styles.verifyIcon}><ShieldCheck size={17} aria-hidden="true" /></span>
                  <div>
                    <strong>Phone verified</strong>
                    <span>Evidence checked by AI</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ───────────── Trust bar ───────────── */}
        <section className={styles.trustBar} aria-label="Why CivicPulse is more credible than social media">
          <div className={`container ${styles.trustInner}`}>
            {TRUST_ITEMS.map((item) => (
              <div key={item.title} className={styles.trustItem}>
                <span className={styles.trustIcon}><item.icon size={19} aria-hidden="true" /></span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ───────────── Two tracks ───────────── */}
        <section className={styles.tracksSection} id="tracks">
          <div className="container">
            <div className={styles.sectionHead}>
              <span className="eyebrow">Two doors. One civic record.</span>
              <h2 className={styles.sectionTitle}>
                Built for the people who use public services. <em>And the people who run them.</em>
              </h2>
              <p className={styles.sectionLead}>
                Social media rewards the loudest post. CivicPulse rewards a clear, verified, evidence-backed report
                that reaches the desk responsible for fixing it.
              </p>
            </div>

            <div className={styles.trackGrid}>
              <article className={`${styles.trackCard} ${styles.trackHospital}`}>
                <HeartPulse className={styles.trackWatermark} size={260} aria-hidden="true" />
                <div className={styles.trackTop}>
                  <span className={`${styles.trackIcon} ${styles.trackIconHospital}`}>
                    <HeartPulse size={25} aria-hidden="true" />
                  </span>
                  <span className={styles.trackKicker}>For Tax ID verified patients, visitors &amp; caregivers</span>
                </div>
                <h3 className={styles.trackTitle}>Tell the hospital what care felt like.</h3>
                <p className={styles.trackText}>
                  A new hospital is more than a building. Rate the things that shape a visit and tell the story behind
                  the score — from the emergency bay at night to the pharmacy queue.
                </p>
                <ul className={styles.trackList}>
                  <li><CheckCircle2 size={17} aria-hidden="true" /><span>Rate care, professionalism, cleanliness, waiting time and facilities</span></li>
                  <li><CheckCircle2 size={17} aria-hidden="true" /><span>Add a photo or a short clip as evidence</span></li>
                  <li><CheckCircle2 size={17} aria-hidden="true" /><span>Sign in with your verified Kwara Tax ID</span></li>
                  <li><CheckCircle2 size={17} aria-hidden="true" /><span>Your Tax ID identifies you to officials, never the public</span></li>
                </ul>
                <div className={styles.trackActions}>
                  <Link href="/report/hospital" className="btn btnPrimary">
                    Report a hospital experience <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                  <Link href="#hospital" className={styles.trackTextLink}>
                    See the hospital spotlight <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </article>

              <article className={`${styles.trackCard} ${styles.trackInfra}`}>
                <Landmark className={styles.trackWatermark} size={260} aria-hidden="true" />
                <div className={styles.trackTop}>
                  <span className={`${styles.trackIcon} ${styles.trackIconInfra}`}>
                    <Landmark size={24} aria-hidden="true" />
                  </span>
                  <span className={`${styles.trackKicker} ${styles.trackKickerInfra}`}>For Tax ID verified citizens</span>
                </div>
                <h3 className={styles.trackTitle}>Watch over the infrastructure your taxes built.</h3>
                <p className={`${styles.trackText} ${styles.trackTextInfra}`}>
                  A broken culvert, a dark street, a school with no roof. Report what you see and how quickly officials
                  respond — with a record that cannot be lost in a comment section.
                </p>
                <ul className={`${styles.trackList} ${styles.trackListInfra}`}>
                  <li><CheckCircle2 size={17} aria-hidden="true" /><span>Requires a verified Kwara Tax ID</span></li>
                  <li><CheckCircle2 size={17} aria-hidden="true" /><span>Roads, drains, water, lights, schools, markets and more</span></li>
                  <li><CheckCircle2 size={17} aria-hidden="true" /><span>Attach evidence so officials can act faster</span></li>
                  <li><CheckCircle2 size={17} aria-hidden="true" /><span>Every report gets a public tracking code</span></li>
                </ul>
                <div className={styles.trackActions}>
                  <Link href="/report/infrastructure" className="btn btnLime">
                    Report infrastructure <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </div>
                <p className={styles.trackNote}>Demo note: the Tax ID registry check is simulated with test identities.</p>
              </article>
            </div>
          </div>
        </section>

        {/* ───────────── Hospital spotlight ───────────── */}
        <section className={styles.hospitalSection} id="hospital">
          <div className="container">
            <div className={styles.hospitalGrid}>
              <div className={styles.hospitalCopy}>
                <span className="eyebrow eyebrowOnDark">In focus · Senator Oluremi Tinubu Hospital</span>
                <h2 className={styles.hospitalTitle}>
                  A new hospital deserves more than a <em>ribbon-cutting.</em>
                </h2>
                <p className={styles.hospitalLead}>
                  Kwara State built the 114-bed specialist hospital in GRA, Ilorin with taxpayers&rsquo; money. It was
                  commissioned on 12 December 2026 with MRI, CT, mammography and digital X-ray equipment. The people it
                  serves should be able to say how it is working — from the night shift to the lift.
                </p>
                <div className={styles.hospitalFacts}>
                  <div className={styles.hospitalFact}>
                    <strong>114</strong>
                    <span>beds</span>
                  </div>
                  <div className={styles.hospitalFact}>
                    <strong>12 Dec 2026</strong>
                    <span>commissioned</span>
                  </div>
                  <div className={styles.hospitalFact}>
                    <strong className={styles.hospitalFactSmall}>MRI · CT · X-ray</strong>
                    <span>diagnostics on site</span>
                  </div>
                </div>
                <div className={styles.hospitalActions}>
                  <Link href="/report/hospital" className="btn btnLime btnLg">
                    Share your experience <ArrowUpRight size={17} aria-hidden="true" />
                  </Link>
                  <Link href="/blueprint#sources" className={styles.textLinkLight}>
                    Sources &amp; context <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className={styles.signalCard}>
                <div className={styles.signalTop}>
                  <span>Early signal · {pulse.reportCount} sample reports</span>
                  <span className="pill pillLime">Demo data</span>
                </div>
                <div className={styles.signalRows}>
                  <div className={styles.signalRow}>
                    <div>
                      <span>Strongest signal</span>
                      <strong>Staff professionalism</strong>
                    </div>
                    <em>{pulse.dimensions.professionalism?.toFixed(1) ?? "—"}<small>/5</small></em>
                  </div>
                  <div className={styles.signalRow}>
                    <div>
                      <span>Biggest gap</span>
                      <strong>Waiting time</strong>
                    </div>
                    <em>{pulse.dimensions.waitingTime?.toFixed(1) ?? "—"}<small>/5</small></em>
                  </div>
                  <div className={styles.signalRow}>
                    <div>
                      <span>Follow-up needed</span>
                      <strong>Facility readiness</strong>
                    </div>
                    <em>{pulse.dimensions.facilityCondition?.toFixed(1) ?? "—"}<small>/5</small></em>
                  </div>
                </div>
                <div className={styles.signalNote}>
                  <Sparkles size={17} aria-hidden="true" />
                  <p>
                    Staff courtesy scores well. Waiting time and facility readiness are the weak points in the sample
                    reports so far.
                  </p>
                </div>
                <p className={styles.signalFoot}>
                  Paraphrased from sample reports for the prototype. Not a clinical audit or official rating.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ───────────── How it works ───────────── */}
        <section className={styles.howSection} id="how">
          <div className="container">
            <div className={styles.sectionHeadCenter}>
              <span className="eyebrow">From a phone to a resolved file</span>
              <h2 className={styles.sectionTitle}>
                Four steps. <em>No guesswork.</em>
              </h2>
              <p className={styles.sectionLead}>
                A report should not disappear into a inbox. Here is how one travels from a citizen&rsquo;s phone to the
                desk that can act on it.
              </p>
            </div>
            <div className={styles.stepsGrid}>
              {STEPS.map((step, index) => {
                const dark = index === STEPS.length - 1;
                return (
                  <article key={step.number} className={`${styles.stepCard}${dark ? ` ${styles.stepCardDark}` : ""}`}>
                    <div className={styles.stepTop}>
                      <span className={styles.stepIcon}><step.icon size={20} aria-hidden="true" /></span>
                      <span className={styles.stepNumber}>{step.number}</span>
                    </div>
                    <h3 className={styles.stepTitle}>{step.title}</h3>
                    <p className={styles.stepText}>{step.text}</p>
                    <div className={styles.stepTags}>
                      {step.tags.map((tag) => (
                        <span key={tag} className="chip">{tag}</span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ───────────── AI triage ───────────── */}
        <section className={styles.aiSection} id="ai">
          <div className="container">
            <div className={styles.aiPanel}>
              <div className={styles.aiCopy}>
                <span className="eyebrow eyebrowOnDark">The trust engine</span>
                <h2 className={styles.sectionTitle}>
                  AI sorts the noise. <em>People make the decisions.</em>
                </h2>
                <p className={styles.aiLead}>
                  Every report gets an explainable triage read in under a second. The demo runs fully on local code, so
                  it works without an API key or internet connection.
                </p>
                <ul className={styles.aiList}>
                  {AI_POINTS.map((point) => (
                    <li key={point.title}>
                      <span className={styles.aiListIcon}><point.icon size={16} aria-hidden="true" /></span>
                      <div>
                        <strong>{point.title}</strong>
                        <p>{point.text}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <Link href="/blueprint#ai" className={styles.linkArrow}>
                  See the AI blueprint <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <div className={styles.aiDemo} aria-label="Example AI triage card from a sample report">
                <div className={styles.aiDemoHead}>
                  <span className="chip chipOnDark"><Sparkles size={13} aria-hidden="true" /> AI triage card</span>
                  <span>Sample report {example.ref}</span>
                </div>
                <div className={styles.aiDemoScoreRow}>
                  <div className={styles.scoreRing} style={{ "--score": example.score } as CSSProperties}>
                    <div>
                      <strong>{example.score}</strong>
                      <span>priority score</span>
                    </div>
                  </div>
                  <div>
                    <span className="pill" data-priority={example.priority}>{PRIORITY_LABELS[example.priority]}</span>
                    <h3>{example.department ?? "Hospital visit"}</h3>
                    <p>{example.assetName} · {example.categoryLabel}</p>
                  </div>
                </div>
                <div className={styles.aiDemoBlock}>
                  <span>AI summary</span>
                  <p>&ldquo;{example.summary}&rdquo;</p>
                </div>
                <div className={styles.aiDemoIndicators}>
                  {example.indicators.map((ind) => (
                    <span
                      key={ind.label}
                      className={`${styles.indicator} ${
                        ind.tone === "good"
                          ? styles.indicatorGood
                          : ind.tone === "warn"
                            ? styles.indicatorWarn
                            : ind.tone === "bad"
                              ? styles.indicatorBad
                              : styles.indicatorNeutral
                      }`}
                    >
                      {ind.tone === "good" ? (
                        <CheckCircle2 size={12} aria-hidden="true" />
                      ) : ind.tone === "neutral" ? (
                        <Info size={12} aria-hidden="true" />
                      ) : (
                        <AlertTriangle size={12} aria-hidden="true" />
                      )}
                      {ind.label}
                    </span>
                  ))}
                </div>
                <div className={styles.aiDemoFoot}>
                  <span>Suggested desk: {example.suggestedDesk}</span>
                  <span>Human review required</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ───────────── For government ───────────── */}
        <section className={styles.govSection} id="government">
          <div className="container">
            <div className={styles.govGrid}>
              <div className={styles.govCopy}>
                <span className="eyebrow">For government officials</span>
                <h2 className={styles.sectionTitle}>
                  A queue that tells officials <em>what to fix first.</em>
                </h2>
                <p className={styles.govLead}>
                  No more sorting complaints from Facebook comments. Officials open one workspace where every report has
                  a priority, a responsible desk, a deadline and a public trail.
                </p>
                <ul className={styles.govList}>
                  {GOV_POINTS.map((point) => (
                    <li key={point.title}>
                      <span className={styles.govListIcon}><CheckCircle2 size={15} aria-hidden="true" /></span>
                      <div>
                        <strong>{point.title}</strong>
                        <p>{point.text}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className={styles.govActions}>
                  <Link href="/official" className="btn btnPrimary btnLg">
                    Open the demo dashboard <ArrowUpRight size={17} aria-hidden="true" />
                  </Link>
                </div>
                <div className={styles.demoCreds}>
                  <span>Demo official</span>
                  <code>official@kwara.gov.ng</code>
                  <code>CivicPulse2026!</code>
                </div>
              </div>

              <div className={styles.govCard}>
                <div className={styles.govCardHead}>
                  <h3>Priority queue</h3>
                  <span className="chip">Demo workspace · sample data</span>
                </div>
                <div className={styles.govRows}>
                  {queue.map((r) => (
                    <Link key={r.id} href="/official" className={styles.govRow}>
                      <div className={styles.govScore}>
                        <span className="pill" data-priority={r.priority}>{PRIORITY_LABELS[r.priority]}</span>
                        <strong>{r.priorityScore}</strong>
                      </div>
                      <div className={styles.govRowMain}>
                        <strong>
                          {r.kind === "hospital"
                            ? `${r.aiCategoryLabel} · ${r.department ?? "Hospital visit"}`
                            : `${r.aiCategoryLabel} · ${r.assetName}`}
                        </strong>
                        <p>
                          {r.kind === "hospital"
                            ? `${r.assetName}${r.lga ? ` · ${r.lga}` : ""}`
                            : `${r.lga ?? "Kwara"} LGA · Tax ID verified`}
                        </p>
                      </div>
                      <div className={styles.govRowMeta}>
                        <span className="statusPill" data-status={r.status}>{STATUS_LABELS[r.status]}</span>
                        <span>{timeAgo(r.createdAt)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
                <div className={styles.govCardFoot}>
                  <Link href="/official" className={styles.cardLink}>
                    Open full dashboard <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <span className={styles.govFootNote}>Sign-in is on the next page</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ───────────── Resolved highlights ───────────── */}
        <section className={styles.resolvedSection}>
          <div className="container">
            <div className={styles.resolvedHead}>
              <div>
                <span className="eyebrow">Closed loop, not a complaint box</span>
                <h2 className={styles.sectionTitle}>
                  Reports that ended with <em>action.</em>
                </h2>
              </div>
              <p className={styles.resolvedIntro}>
                Every public update is written on the tracking timeline. These three sample resolutions come from the
                demo dataset.
              </p>
            </div>
            <div className={styles.resolvedGrid}>
              {resolved.map((item) => (
                <article key={item.ref} className={styles.resolvedCard}>
                  <div className={styles.resolvedTop}>
                    <span className={styles.resolvedIcon}>
                      <CheckCircle2 size={18} aria-hidden="true" />
                    </span>
                    <span className="chip">
                      {item.kind === "hospital" ? "Hospital" : "Infrastructure"}
                    </span>
                    <span className={styles.resolvedRef}>Sample · {item.ref}</span>
                  </div>
                  <h3>
                    {item.kind === "hospital"
                      ? `${item.categoryLabel} at Remi Tinubu Hospital`
                      : item.assetName}
                  </h3>
                  <p>{item.resolutionNote ?? "Resolved by the responsible team."}</p>
                  <div className={styles.resolvedFoot}>
                    <span>Resolved {formatDate(item.resolvedAt)}</span>
                    <span>{item.categoryLabel}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ───────────── Final CTA ───────────── */}
        <section className={styles.ctaSection}>
          <div className="container">
            <div className={styles.ctaPanel}>
              <div>
                <span className="eyebrow eyebrowOnDark">Your turn</span>
                <h2>
                  See it. Report it. <em>Track it.</em>
                </h2>
                <p>
                  Whether it is a night shift at the new hospital or a culvert swallowing the road, a verified report
                  gives government a first-hand record it can act on.
                </p>
              </div>
              <div className={styles.ctaActions}>
                <Link href="/report/hospital" className="btn btnLime btnLg">
                  Report a hospital experience <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
                <Link href="/report/infrastructure" className="btn btnOutlineLight btnLg">
                  Report infrastructure <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
                <Link href="/track" className={styles.ctaTrack}>
                  Already reported? Track your code <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
