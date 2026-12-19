"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  ChevronRight,
  CircleCheck,
  CircleDot,
  CircleHelp,
  ClipboardCheck,
  Clock,
  CopyCheck,
  Info,
  Inbox,
  Landmark,
  Loader2,
  LockKeyhole,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { StarRating } from "@/components/StarRating";
import { formatDate, formatDateTime, initials, timeUntil } from "@/lib/format";
import {
  DEPARTMENTS,
  departmentForCategory,
  INFRA_TYPES,
  kindLabel,
  PRIORITY_LABELS,
  reporterTypeLabel,
  SEVERITIES,
  severityLabel,
  STATUS_LABELS,
  STATUS_ORDER,
} from "@/lib/labels";
import type { EvidenceView, ReportDetail, ReportStatus } from "@/lib/types";
import styles from "./dashboard.module.css";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function eventMeta(type: string): {
  label: string;
  tone: "system" | "ai" | "official" | "warn" | "resolved";
  Icon: typeof Inbox;
} {
  switch (type) {
    case "received":
      return { label: "Report received", tone: "system", Icon: Inbox };
    case "ai_triaged":
      return { label: "AI triage", tone: "ai", Icon: Sparkles };
    case "acknowledged":
      return { label: "Acknowledged", tone: "official", Icon: ShieldCheck };
    case "assigned":
      return { label: "Assigned", tone: "official", Icon: ClipboardCheck };
    case "in_progress":
      return { label: "Work in progress", tone: "official", Icon: Wrench };
    case "needs_info":
      return { label: "More information needed", tone: "warn", Icon: CircleHelp };
    case "resolved":
      return { label: "Resolved", tone: "resolved", Icon: CircleCheck };
    case "closed":
      return { label: "Closed", tone: "system", Icon: LockKeyhole };
    case "official_update":
      return { label: "Official update", tone: "official", Icon: MessageCircle };
    default:
      return { label: "Update", tone: "system", Icon: CircleDot };
  }
}

function evidenceQualityMeta(ev: EvidenceView): { label: string; className: string } {
  if (ev.mimeType === "image/svg+xml") return { label: "Sample illustration", className: styles.qNeutral };
  if (ev.kind === "video") return { label: "Video clip", className: styles.qNeutral };
  if (ev.quality === "good") return { label: "Image check passed", className: styles.qGood };
  if (ev.quality === "fair") return { label: "Fair image quality", className: styles.qFair };
  if (ev.quality === "poor") return { label: "Dark or blurry", className: styles.qBad };
  return { label: "Image attached", className: styles.qNeutral };
}

export function ReportDetailClient({ initialReport }: { initialReport: ReportDetail }) {
  const router = useRouter();
  const [report, setReport] = useState<ReportDetail>(initialReport);
  const [status, setStatus] = useState<ReportStatus>(initialReport.status);
  const [department, setDepartment] = useState(
    initialReport.assignedDepartment ??
      departmentForCategory(initialReport.kind, initialReport.aiCategory),
  );
  const [response, setResponse] = useState("");
  const [resolution, setResolution] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const isHospital = report.kind === "hospital";
  const resolved = report.status === "resolved" || report.status === "closed";
  const due = timeUntil(report.slaDueAt);
  const overdue = !resolved && now != null && new Date(report.slaDueAt).getTime() < now;
  const latestEventId = report.timeline[report.timeline.length - 1]?.id;

  const deskOptions: string[] = [...DEPARTMENTS];
  if (report.assignedDepartment && !deskOptions.includes(report.assignedDepartment)) {
    deskOptions.unshift(report.assignedDepartment);
  }

  const typeLabel =
    INFRA_TYPES.find((t) => t.value === report.assetType)?.label ?? report.assetType ?? "Public asset";
  const title = isHospital
    ? `${report.aiCategoryLabel} at ${report.assetName}`
    : report.assetName;
  const subtitleParts = [
    kindLabel(report.kind),
    report.aiCategoryLabel,
    isHospital && report.department ? report.department : null,
    report.lga ? `${report.lga}${isHospital ? "" : " LGA"}` : null,
    `Submitted ${formatDateTime(report.createdAt)}`,
  ].filter(Boolean);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const respTrim = response.trim();
    const resTrim = resolution.trim();

    if (["assigned", "in_progress", "resolved"].includes(status) && !department) {
      setFeedback({ tone: "error", text: "Choose a responsible desk before saving." });
      return;
    }
    const needsInfoNeedsMessage =
      status === "needs_info" &&
      ((report.status !== "needs_info" && respTrim.length < 10) || (respTrim.length > 0 && respTrim.length < 10));
    if (needsInfoNeedsMessage) {
      setFeedback({
        tone: "error",
        text: "Write a public message telling the reporter what information you need (at least 10 characters).",
      });
      return;
    }
    if (
      status === "resolved" &&
      resTrim.length < 10 &&
      !(report.status === "resolved" && report.resolutionNote)
    ) {
      setFeedback({ tone: "error", text: "Add a resolution note before marking this report as resolved." });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          assignedDepartment: department,
          officialResponse: respTrim,
          resolutionNote: status === "resolved" ? resTrim : "",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; report?: ReportDetail };
      if (!res.ok || !data.report) {
        setFeedback({ tone: "error", text: data.error ?? "We could not save the update. Please try again." });
        return;
      }
      setReport(data.report);
      setStatus(data.report.status);
      setDepartment(data.report.assignedDepartment ?? department);
      setResponse("");
      setResolution("");
      setFeedback({ tone: "success", text: "Update saved. The public timeline now shows this change." });
      router.refresh();
    } catch {
      setFeedback({ tone: "error", text: "Network problem. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.detail}>
      <Link href="/dashboard" className={styles.detailBack}>
        <ArrowLeft size={14} aria-hidden="true" /> Back to queue
      </Link>

      <header className={styles.detailHead}>
        <div className={styles.detailHeadMain}>
          <div className={styles.detailBadges}>
            <span className="pill" data-priority={report.priority}>{PRIORITY_LABELS[report.priority]} priority</span>
            <span className="statusPill" data-status={report.status} data-testid="detail-status">{STATUS_LABELS[report.status]}</span>
            <span className={styles.detailRef}>Ref {report.ref}</span>
          </div>
          <h1 className={styles.detailTitle}>{title}</h1>
          <p className={styles.detailSub}>{subtitleParts.join(" · ")}</p>
        </div>
        <div className={styles.detailHeadSide}>
          {resolved ? (
            <div className={styles.resolvedStamp}>
              <CircleCheck size={20} aria-hidden="true" />
              <div>
                <span>Resolved</span>
                <strong>{formatDateTime(report.resolvedAt)}</strong>
              </div>
            </div>
          ) : (
            <div className={`${styles.slaBox}${overdue ? ` ${styles.slaBoxOverdue}` : ""}`}>
              <Clock size={20} aria-hidden="true" />
              <div>
                <span>First response target</span>
                <strong>{now != null ? due.text : formatDateTime(report.slaDueAt)}</strong>
                <small>{formatDateTime(report.slaDueAt)}</small>
              </div>
            </div>
          )}
        </div>
      </header>

      <div className={styles.detailGrid}>
        <div className={styles.detailMain}>
          {/* Narrative */}
          <section className={`${styles.panel} ${styles.panelNarrative}`} aria-label="Reporter narrative">
            <div className={styles.panelHead}>
              <div>
                <h2>What the reporter said</h2>
                <p>
                  {isHospital
                    ? `${reporterTypeLabel(report.reporterType)} report · ${report.department ?? "Hospital"} · visit date ${formatDate(report.visitDate)}`
                    : `Observed ${formatDate(report.visitDate)} · ${report.locationDetail ?? report.lga ?? "Location not stated"}`}
                </p>
              </div>
              <span className={styles.panelMeta}>{report.selectedCategoryLabel}</span>
            </div>
            <p className={styles.narrativeText}>{report.narrative}</p>

            {isHospital ? (
              <div className={styles.detailFacts}>
                <div className={styles.detailFact}>
                  <span>Overall rating</span>
                  <div className={styles.factStars}>
                    <StarRating value={report.overallRating ?? 0} size={15} />
                    <strong>{report.overallRating ?? "—"}/5</strong>
                  </div>
                </div>
                <div className={styles.detailFact}>
                  <span>Staff professionalism</span>
                  <div className={styles.factStars}>
                    <StarRating value={report.ratings?.professionalism ?? 0} size={15} />
                    <strong>{report.ratings?.professionalism ?? "—"}/5</strong>
                  </div>
                </div>
                <div className={styles.detailFact}>
                  <span>Cleanliness</span>
                  <div className={styles.factStars}>
                    <StarRating value={report.ratings?.cleanliness ?? 0} size={15} />
                    <strong>{report.ratings?.cleanliness ?? "—"}/5</strong>
                  </div>
                </div>
                <div className={styles.detailFact}>
                  <span>Waiting time</span>
                  <div className={styles.factStars}>
                    <StarRating value={report.ratings?.waitingTime ?? 0} size={15} />
                    <strong>{report.ratings?.waitingTime ?? "—"}/5</strong>
                  </div>
                </div>
                <div className={styles.detailFact}>
                  <span>Facility condition</span>
                  <div className={styles.factStars}>
                    <StarRating value={report.ratings?.facilityCondition ?? 0} size={15} />
                    <strong>{report.ratings?.facilityCondition ?? "—"}/5</strong>
                  </div>
                </div>
                <div className={styles.detailFact}>
                  <span>Would recommend</span>
                  <strong>{report.wouldRecommend == null ? "—" : report.wouldRecommend ? "Yes" : "No, not yet"}</strong>
                </div>
              </div>
            ) : (
              <div className={styles.detailFacts}>
                <div className={styles.detailFact}>
                  <span>Asset type</span>
                  <strong>{typeLabel}</strong>
                </div>
                <div className={styles.detailFact}>
                  <span>Reporter severity</span>
                  <strong>{severityLabel(report.severity)}</strong>
                </div>
                <div className={styles.detailFact}>
                  <span>LGA</span>
                  <strong>{report.lga ?? "—"}</strong>
                </div>
                <div className={styles.detailFact}>
                  <span>Date observed</span>
                  <strong>{formatDate(report.visitDate)}</strong>
                </div>
                <div className={`${styles.detailFact} ${styles.detailFactWide}`}>
                  <span>Location detail</span>
                  <strong>{report.locationDetail ?? report.lga ?? "—"}</strong>
                </div>
              </div>
            )}
          </section>

          {/* Evidence */}
          <section className={`${styles.panel} ${styles.panelEvidence}`} aria-label="Evidence">
            <div className={styles.panelHead}>
              <div>
                <h2>Evidence</h2>
                <p>Private to authorised officials and the reporter. Not shown on public tracking.</p>
              </div>
              <span className={styles.panelMeta}>
                {report.evidence.length} {report.evidence.length === 1 ? "file" : "files"}
              </span>
            </div>
            {report.evidence.length === 0 ? (
              <p className={styles.mutedText}>No evidence was attached to this report.</p>
            ) : (
              <div className={styles.evidenceGrid}>
                {report.evidence.map((ev) => {
                  const q = evidenceQualityMeta(ev);
                  const caption = (
                    <>
                      <strong>{ev.originalName}</strong>
                      <div>
                        <span className={q.className}>{q.label}</span>
                        <span>
                          {ev.width && ev.height ? `${ev.width}×${ev.height} · ` : ""}
                          {formatBytes(ev.sizeBytes)}
                        </span>
                      </div>
                    </>
                  );
                  return ev.kind === "image" ? (
                    <a
                      key={ev.id}
                      href={ev.url}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.evidenceItem}
                      title="Open full evidence in a new tab"
                    >
                      <div className={styles.evidenceFrame}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={ev.url} alt={`Evidence for ${report.ref}: ${ev.originalName}`} loading="lazy" />
                      </div>
                      <div className={styles.evidenceCaption}>{caption}</div>
                    </a>
                  ) : (
                    <div key={ev.id} className={styles.evidenceItem}>
                      <div className={styles.evidenceFrame}>
                        <video src={ev.url} controls preload="metadata" />
                      </div>
                      <div className={styles.evidenceCaption}>{caption}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Timeline */}
          <section className={`${styles.panel} ${styles.panelTimeline}`} aria-label="Case timeline">
            <div className={styles.panelHead}>
              <div>
                <h2>Case timeline</h2>
                <p>The public record. Each entry below is also visible on the reporter&rsquo;s tracking page.</p>
              </div>
              <span className={styles.panelMeta}>{report.timeline.length} events</span>
            </div>
            <ol className={styles.dTimeline}>
              {report.timeline.map((event) => {
                const meta = eventMeta(event.type);
                const latest = event.id === latestEventId;
                return (
                  <li key={event.id} className={styles.dTimelineItem}>
                    <div className={styles.dTimelineMarker} data-tone={meta.tone}>
                      <meta.Icon size={15} aria-hidden="true" />
                    </div>
                    <div className={styles.dTimelineBody}>
                      <div className={styles.dTimelineTop}>
                        <span className={styles.dTimelineType}>{meta.label}</span>
                        <time dateTime={event.createdAt} className={styles.dTimelineTime}>
                          {formatDateTime(event.createdAt)}
                        </time>
                      </div>
                      <p className={styles.dTimelineMsg}>{event.message}</p>
                      {latest && <span className={styles.latestTag}>Latest</span>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <aside className={styles.detailSide}>
          {/* AI triage */}
          <section className={`${styles.panel} ${styles.panelAi}`} aria-label="AI triage details">
            <div className={styles.panelHead}>
              <div>
                <h2>AI triage</h2>
                <p>{report.aiModel}</p>
              </div>
              <span className={styles.panelMeta}><Sparkles size={12} aria-hidden="true" /> Advisory</span>
            </div>
            <div className={styles.aiTop}>
              <div className={styles.aiRing} style={{ "--score": report.priorityScore } as CSSProperties}>
                <div>
                  <strong>{report.priorityScore}</strong>
                  <span>score</span>
                </div>
              </div>
              <div>
                <span className="pill" data-priority={report.priority}>{PRIORITY_LABELS[report.priority]}</span>
                <h3>{report.aiCategoryLabel}</h3>
                <p>
                  {Math.round(report.aiConfidence * 100)}% confidence · {report.aiSentiment} tone · urgency {report.aiUrgency}/5
                </p>
              </div>
            </div>
            <p className={styles.aiSummary}>{report.aiSummary}</p>
            <ul className={styles.aiIndicators}>
              {report.aiIndicators.map((ind) => (
                <li
                  key={ind.label}
                  className={
                    ind.tone === "good"
                      ? styles.aiIndGood
                      : ind.tone === "warn"
                        ? styles.aiIndWarn
                        : ind.tone === "bad"
                          ? styles.aiIndBad
                          : styles.aiIndNeutral
                  }
                >
                  {ind.tone === "good" ? (
                    <ShieldCheck size={12} aria-hidden="true" />
                  ) : ind.tone === "neutral" ? (
                    <Info size={12} aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={12} aria-hidden="true" />
                  )}
                  {ind.label}
                </li>
              ))}
            </ul>
            <div className={styles.aiMetaRow}>
              <span>Spam risk <strong>{Math.round(report.aiSpamScore * 100)}%</strong></span>
              <span>Reporter topic <strong>{report.selectedCategoryLabel}</strong></span>
            </div>
            {report.duplicates.length > 0 && (
              <div className={styles.dupBox}>
                <strong><CopyCheck size={14} aria-hidden="true" /> Possible duplicate</strong>
                {report.duplicates.map((dup) => (
                  <Link key={dup.id} href={`/dashboard/reports/${dup.id}`}>
                    <span>{dup.ref}</span>
                    <span className="statusPill" data-status={dup.status}>{STATUS_LABELS[dup.status]}</span>
                    <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            )}
            <p className={styles.aiFoot}>
              <Info size={13} aria-hidden="true" /> Advisory only. A person must review this before action.
            </p>
          </section>

          {/* Official action */}
          <section className={`${styles.panel} ${styles.panelAction}`} aria-label="Official action">
            <div className={styles.panelHead}>
              <div>
                <h2>Official action</h2>
                <p>Saved changes appear on the public timeline.</p>
              </div>
            </div>

            {feedback && (
              <div
                className={feedback.tone === "success" ? styles.feedbackSuccess : styles.feedbackError}
                role={feedback.tone === "error" ? "alert" : "status"}
                data-testid="action-feedback"
              >
                {feedback.tone === "success" ? <CircleCheck size={15} aria-hidden="true" /> : <AlertTriangle size={15} aria-hidden="true" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <form className={styles.actionForm} onSubmit={handleSave}>
              <div className={styles.actionRow}>
                <div className={styles.field}>
                  <label htmlFor="action-status">Status</label>
                  <select
                    id="action-status"
                    data-testid="status-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ReportStatus)}
                  >
                    {STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="action-desk">Responsible desk</label>
                  <select
                    id="action-desk"
                    data-testid="desk-select"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  >
                    <option value="">Choose a desk</option>
                    {deskOptions.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              {(report.officialResponse || report.resolutionNote) && (
                <div className={styles.existingNotes}>
                  {report.officialResponse && (
                    <div>
                      <span>Current official response</span>
                      <p>{report.officialResponse}</p>
                    </div>
                  )}
                  {report.resolutionNote && report.resolutionNote !== report.officialResponse && (
                    <div>
                      <span>Current resolution note</span>
                      <p>{report.resolutionNote}</p>
                    </div>
                  )}
                </div>
              )}

              <div className={styles.field}>
                <label htmlFor="action-response">
                  <span>
                    Public update {status === "needs_info" && report.status !== "needs_info" ? "(required)" : "(optional)"}
                  </span>
                  <span className={styles.optionalHint}>{response.length}/1200</span>
                </label>
                <textarea
                  id="action-response"
                  data-testid="response-input"
                  className={styles.textarea}
                  rows={4}
                  maxLength={1200}
                  value={response}
                  onChange={(e) => setResponse(e.target.value)}
                  placeholder={
                    status === "needs_info"
                      ? "Tell the reporter what is missing: street, landmark, date or photo…"
                      : "Write a short update for the reporter and the public timeline."
                  }
                />
              </div>

              {status === "resolved" && (
                <div className={styles.field}>
                  <label htmlFor="action-resolution">
                    <span>Resolution note {report.resolutionNote ? "(add or replace)" : "(required)"}</span>
                    <span className={styles.optionalHint}>{resolution.length}/1200</span>
                  </label>
                  <textarea
                    id="action-resolution"
                    data-testid="resolution-input"
                    className={styles.textarea}
                    rows={3}
                    maxLength={1200}
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                    placeholder="What was done? When? Who confirmed it?"
                  />
                </div>
              )}

              <button type="submit" className="btn btnPrimary btnBlock" disabled={saving} data-testid="save-update-btn">
                {saving ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
                {saving ? "Saving update…" : "Save update"}
              </button>
              <p className={styles.actionHint}>
                Updates are public. Do not include personal data about the reporter or individual staff.
              </p>
            </form>
          </section>

          {/* Reporter */}
          <section className={`${styles.panel} ${styles.panelReporter}`} aria-label="Reporter and trust">
            <div className={styles.panelHead}>
              <div>
                <h2>Reporter &amp; trust</h2>
                <p>Visible to officials only.</p>
              </div>
            </div>
            <div className={styles.reporterTop}>
              <span className={styles.reporterAvatar} aria-hidden="true">{initials(report.reporter.label)}</span>
              <div>
                <strong>{report.reporter.label}</strong>
                <span>{report.reporter.verified === "tax" ? "Tax ID verified citizen" : "Phone-verified hospital user"}</span>
              </div>
              <span className={report.reporter.verified === "tax" ? styles.trustBadgeTax : styles.trustBadgePhone}>
                {report.reporter.verified === "tax" ? <ShieldCheck size={12} aria-hidden="true" /> : <Inbox size={12} aria-hidden="true" />}
                {report.reporter.verified === "tax" ? "Tax ID" : "Phone"}
              </span>
            </div>
            <dl className={styles.reporterList}>
              <div>
                <dt>Phone</dt>
                <dd>{report.reporter.phoneLast4 ? `•••• ${report.reporter.phoneLast4}` : "Not provided"}</dd>
              </div>
              <div>
                <dt>Tax ID</dt>
                <dd>{report.reporter.taxIdLast4 ? `•••• ${report.reporter.taxIdLast4}` : "Not provided"}</dd>
              </div>
              <div>
                <dt>Trust score</dt>
                <dd className={styles.trustScoreWrap}>
                  <span className={styles.trustBar}>
                    <span style={{ width: `${Math.min(100, Math.max(0, report.reporter.trustScore))}%` }} />
                  </span>
                  <strong>{report.reporter.trustScore}/100</strong>
                </dd>
              </div>
              <div>
                <dt>Reports submitted</dt>
                <dd>{report.reporter.reportsSubmitted}</dd>
              </div>
            </dl>
            <p className={styles.privacyLine}>
              <LockKeyhole size={13} aria-hidden="true" /> Public tracking never shows the reporter&rsquo;s name, phone,
              evidence or full story.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
