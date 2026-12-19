import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  CircleDot,
  CircleHelp,
  ClipboardCheck,
  Clock,
  HeartPulse,
  Inbox,
  Landmark,
  LockKeyhole,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { formatDate, formatDateTime, timeAgo, timeUntil } from "@/lib/format";
import { kindLabel, PRIORITY_LABELS, STATUS_LABELS } from "@/lib/labels";
import type { TrackedReport } from "@/lib/types";
import styles from "./track.module.css";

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

export function TrackView({ report }: { report: TrackedReport }) {
  const isHospital = report.kind === "hospital";
  const KindIcon = isHospital ? HeartPulse : Landmark;
  const due = timeUntil(report.slaDueAt);
  const resolved = report.status === "resolved" || report.status === "closed";
  const latestId = report.timeline[report.timeline.length - 1]?.id;

  return (
    <>
      <section className={styles.hero}>
        <div className="container">
          <Link href="/track" className={styles.backLink}>
            <ArrowLeft size={14} aria-hidden="true" /> Track another report
          </Link>
          <span className={styles.heroBadge}>
            <KindIcon size={14} aria-hidden="true" /> {kindLabel(report.kind)}
          </span>
          <h1 className={styles.heroTitle}>
            {isHospital ? (
              <>
                Hospital experience at <em>{report.assetName}</em>
              </>
            ) : (
              <>{report.assetName}</>
            )}
          </h1>
          <p className={styles.heroSub}>
            {report.categoryLabel}
            {report.lga ? ` · ${report.lga}${isHospital ? "" : " LGA"}` : ""}
            {isHospital ? " · Hospital experience" : " · Public infrastructure"}
          </p>
          <div className={styles.heroMeta}>
            <span className="statusPill" data-status={report.status} data-testid="track-status">
              {STATUS_LABELS[report.status]}
            </span>
            <span className="pill" data-priority={report.priority}>{PRIORITY_LABELS[report.priority]} priority</span>
            <span className={styles.refChip}>
              <span>Ref</span>
              <code>{report.ref}</code>
              <CopyButton value={report.ref} label="Copy" copiedLabel="Copied" />
            </span>
            <span className={styles.heroDate}>Submitted {formatDateTime(report.submittedAt)}</span>
          </div>
        </div>
      </section>

      <div className={`container ${styles.viewContainer}`}>
        <div className={styles.viewGrid}>
          <section className={`${styles.card} ${styles.timelineCard}`} aria-label="Public timeline">
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>Public timeline</h2>
              <span className={styles.cardMeta}>Updated {timeAgo(report.updatedAt)}</span>
            </div>

            {report.status === "needs_info" && (
              <div className={styles.noticeWarn}>
                <CircleHelp size={18} aria-hidden="true" />
                <div>
                  <strong>The office needs more information.</strong>
                  <p>
                    The reporter will be contacted on their verified phone number. Once the missing detail is added,
                    the report continues through the queue.
                  </p>
                </div>
              </div>
            )}
            {resolved && (
              <div className={styles.noticeDone}>
                <CircleCheck size={18} aria-hidden="true" />
                <div>
                  <strong>Resolved {report.resolvedAt ? formatDate(report.resolvedAt) : ""}.</strong>
                  <p>The resolution note is recorded below and on the timeline.</p>
                </div>
              </div>
            )}

            <ol className={styles.timeline}>
              {report.timeline.map((event) => {
                const meta = eventMeta(event.type);
                const latest = event.id === latestId;
                return (
                  <li key={event.id} className={`${styles.timelineItem}${latest ? ` ${styles.timelineItemLatest}` : ""}`}>
                    <div className={styles.timelineMarker} data-tone={meta.tone}>
                      <meta.Icon size={15} aria-hidden="true" />
                    </div>
                    <div className={styles.timelineBody}>
                      <div className={styles.timelineTop}>
                        <span className={styles.timelineType}>{meta.label}</span>
                        <time dateTime={event.createdAt} className={styles.timelineTime}>
                          {formatDateTime(event.createdAt)}
                        </time>
                      </div>
                      <p className={styles.timelineMsg}>{event.message}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <aside className={styles.sideCol}>
            <section className={`${styles.card} ${styles.snapshotCard}`} aria-label="Report snapshot">
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>Report snapshot</h2>
              </div>
              <dl className={styles.snapshotList}>
                <div>
                  <dt>Report type</dt>
                  <dd>{kindLabel(report.kind)}</dd>
                </div>
                <div>
                  <dt>Category</dt>
                  <dd>{report.categoryLabel}</dd>
                </div>
                <div>
                  <dt>{isHospital ? "Hospital" : "Location"}</dt>
                  <dd>{isHospital ? report.assetName : `${report.assetName}${report.lga ? `, ${report.lga} LGA` : ""}`}</dd>
                </div>
                <div>
                  <dt>Responsible desk</dt>
                  <dd>{report.department ?? "Not assigned yet"}</dd>
                </div>
                <div>
                  <dt>Submitted</dt>
                  <dd>{formatDateTime(report.submittedAt)}</dd>
                </div>
                <div>
                  <dt>First response target</dt>
                  <dd>
                    {formatDateTime(report.slaDueAt)}
                    {!resolved && (
                      <span className={due.overdue ? styles.overdue : styles.due}>{due.text}</span>
                    )}
                  </dd>
                </div>
                {report.resolvedAt && (
                  <div>
                    <dt>Resolved</dt>
                    <dd>{formatDateTime(report.resolvedAt)}</dd>
                  </div>
                )}
              </dl>
            </section>

            <section className={`${styles.card} ${styles.responseCard}`} aria-label="Official response">
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>Official response</h2>
              </div>
              {report.resolutionNote ? (
                <div className={styles.responseBlock}>
                  <span>Resolution note</span>
                  <p>{report.resolutionNote}</p>
                </div>
              ) : null}
              {report.officialResponse && report.officialResponse !== report.resolutionNote ? (
                <div className={styles.responseBlock}>
                  <span>{report.resolutionNote ? "Earlier official response" : "Latest official response"}</span>
                  <p>{report.officialResponse}</p>
                </div>
              ) : null}
              {!report.resolutionNote && !report.officialResponse && (
                <p className={styles.responseEmpty}>
                  No official response yet. The report is in the queue and its deadline is shown above.
                </p>
              )}
              <p className={styles.privacyNote}>
                <LockKeyhole size={13} aria-hidden="true" /> Public tracking never shows the reporter&rsquo;s name,
                phone number, evidence or full story.
              </p>
            </section>
          </aside>
        </div>

        <div className={styles.actionBand}>
          <div>
            <span className="eyebrow">Keep the record moving</span>
            <h2 className={styles.actionTitle}>Something else worth reporting?</h2>
            <p>Every verified report adds to the public picture of how Kwara&rsquo;s services are working.</p>
          </div>
          <div className={styles.actionButtons}>
            <Link href="/report/hospital" className="btn btnPrimary btnSm">
              <HeartPulse size={15} aria-hidden="true" /> Hospital experience
            </Link>
            <Link href="/report/infrastructure" className="btn btnGhost btnSm">
              <Landmark size={15} aria-hidden="true" /> Infrastructure <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
            <Link href="/track" className={styles.actionLink}>
              Track another <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
