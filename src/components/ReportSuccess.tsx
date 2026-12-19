"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CircleCheck,
  Clock,
  Info,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CopyButton } from "./CopyButton";
import { PRIORITY_LABELS } from "@/lib/labels";
import type { AiIndicator, Priority, ReportKind } from "@/lib/types";
import styles from "./report.module.css";

export interface SubmitSuccess {
  ref: string;
  ai: {
    priority: Priority;
    priorityScore: number;
    categoryLabel: string;
    summary: string;
    indicators: AiIndicator[];
    flags: string[];
    confidence: number;
    slaHours: number;
    suggestedDepartment: string;
    duplicateRefs: string[];
  };
}

function slaText(hours: number): string {
  if (hours <= 24) return `${hours} hours`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"}`;
}

export function ReportSuccess({
  kind,
  result,
  onReset,
}: {
  kind: ReportKind;
  result: SubmitSuccess;
  onReset: () => void;
}) {
  const { ai } = result;
  const priorityLabel = PRIORITY_LABELS[ai.priority];
  const isHospital = kind === "hospital";

  return (
    <div className={styles.successContainer}>
      <div className={styles.successCard}>
        <div className={styles.successTop}>
          <span className={styles.successIcon}>
            <CircleCheck size={32} aria-hidden="true" />
          </span>
          <span className="eyebrow">Report received</span>
          <h2 className={styles.successTitle}>
            Thank you. Your voice is now <em>on record.</em>
          </h2>
          <p className={styles.successLead}>
            {isHospital
              ? "Your hospital report is with the service delivery desk. Here is your tracking code and the first read from the AI triage engine."
              : "Your Tax ID verified infrastructure report is with the service delivery desk. Here is your tracking code and the first read from the AI triage engine."}
          </p>

          <div className={styles.refBox}>
            <div>
              <span className={styles.refLabel}>Your tracking code</span>
              <div className={styles.refCode} data-testid="report-ref">{result.ref}</div>
            </div>
            <div className={styles.refActions}>
              <CopyButton value={result.ref} label="Copy code" copiedLabel="Copied" />
              <Link href={`/track/${result.ref}`} className="btn btnPrimary btnSm">
                Track this report <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <p className={styles.successPrivacy}>
            <LockKeyhole size={13} aria-hidden="true" /> Keep this code. Public tracking shows status and official
            updates only — never your name, phone number, evidence or full story.
          </p>
        </div>

        <div className={styles.triagePanel}>
          <div className={styles.triageScore}>
            <div className={styles.scoreRing} style={{ "--score": ai.priorityScore } as CSSProperties}>
              <div>
                <strong>{ai.priorityScore}</strong>
                <span>priority score</span>
              </div>
            </div>
            <span className="pill" data-priority={ai.priority}>{priorityLabel}</span>
          </div>
          <div className={styles.triageBody}>
            <div className={styles.triageHead}>
              <span className={styles.triageKicker}>
                <Sparkles size={14} aria-hidden="true" /> AI triage · first read
              </span>
              <span className={styles.triageConfidence}>{Math.round(ai.confidence * 100)}% confidence</span>
            </div>
            <h3 className={styles.triageTitle}>{ai.categoryLabel}</h3>
            <p className={styles.triageSummary}>{ai.summary}</p>
            <div className={styles.triagePills}>
              {ai.indicators.map((ind) => (
                <span
                  key={ind.label}
                  className={
                    ind.tone === "good"
                      ? styles.triGood
                      : ind.tone === "warn"
                        ? styles.triWarn
                        : ind.tone === "bad"
                          ? styles.triBad
                          : styles.triNeutral
                  }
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
            <div className={styles.triageMeta}>
              <span><Clock size={14} aria-hidden="true" /> First response target: within {slaText(ai.slaHours)}</span>
              <span><ShieldCheck size={14} aria-hidden="true" /> Suggested desk: {ai.suggestedDepartment}</span>
              <span>A person must review this before action.</span>
            </div>
          </div>
        </div>

        <div className={styles.nextGrid}>
          <div className={styles.nextStep}>
            <span className={styles.nextIconDone}><CheckCircle2 size={17} aria-hidden="true" /></span>
            <div>
              <strong>Received &amp; triaged</strong>
              <p>Saved now with a public receipt and an explainable AI score.</p>
            </div>
          </div>
          <div className={styles.nextStep}>
            <span className={styles.nextIcon}><Clock size={17} aria-hidden="true" /></span>
            <div>
              <strong>Official review</strong>
              <p>The suggested desk reviews the evidence and assigns the report.</p>
            </div>
          </div>
          <div className={styles.nextStep}>
            <span className={styles.nextIcon}><ShieldCheck size={17} aria-hidden="true" /></span>
            <div>
              <strong>Public updates</strong>
              <p>Every assignment and resolution appears on your tracking page.</p>
            </div>
          </div>
        </div>

        <div className={styles.successActions}>
          <Link href={`/track/${result.ref}`} className="btn btnPrimary">
            Open tracking page <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <button type="button" className="btn btnGhost" onClick={onReset}>
            {isHospital ? "Send another hospital report" : "Send another infrastructure report"}
          </button>
          <Link href="/" className={styles.successHomeLink}>
            Back to home <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <p className={styles.successFoot}>
        Demo note: sample data and the service delivery desk are simulated for the hackathon prototype. No message was
        sent to a real government office.
      </p>
    </div>
  );
}
