import Link from "next/link";
import { ArrowLeft, CheckCircle2, HeartPulse, Landmark } from "lucide-react";
import type { ReportKind } from "@/lib/types";
import styles from "./report.module.css";

const COPY: Record<
  ReportKind,
  { badge: string; title: React.ReactNode; lead: string; aside: string[] }
> = {
  hospital: {
    badge: "Hospital experience",
    title: (
      <>
        Tell us how the hospital <em>cared for you.</em>
      </>
    ),
    lead: "For Tax ID verified patients, visitors and caregivers at Senator Oluremi Tinubu Hospital and other public hospitals in Kwara. Your Tax ID identifies you to officials. Your name is never shown publicly.",
    aside: [
      "A verified Kwara Tax ID (10 digits) and your full name as on the tax record",
      "About 2 minutes to complete",
      "Photos or a short clip (optional)",
      "No phone number needed",
    ],
  },
  infrastructure: {
    badge: "Public infrastructure",
    title: (
      <>
        Report what you see. <em>Track what happens next.</em>
      </>
    ),
    lead: "For Kwara citizens with a verified Tax ID. Tell government what is broken, where it is, and how it affects people.",
    aside: [
      "A verified Kwara Tax ID (10 digits) and your full name as on the tax record",
      "No phone number needed",
      "Street, landmark and LGA",
      "Photos or a short clip (optional)",
    ],
  },
};

export function ReportIntro({ kind }: { kind: ReportKind }) {
  const copy = COPY[kind];
  const Icon = kind === "hospital" ? HeartPulse : Landmark;
  return (
    <section className={styles.intro}>
      <div className={`container ${styles.introGrid}`}>
        <div className={styles.introCopy}>
          <Link href="/" className={styles.backLink}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to home
          </Link>
          <span className={styles.introBadge}>
            <Icon size={14} aria-hidden="true" /> {copy.badge}
          </span>
          <h1 className={styles.introTitle}>{copy.title}</h1>
          <p className={styles.introLead}>{copy.lead}</p>
        </div>
        <aside className={styles.introAside} aria-label="What you need">
          <span className={styles.asideLabel}>What you need</span>
          <ul>
            {copy.aside.map((item) => (
              <li key={item}>
                <CheckCircle2 size={16} aria-hidden="true" /> {item}
              </li>
            ))}
          </ul>
          <p className={styles.asideNote}>
            {kind === "hospital"
              ? "Your Tax ID, name, evidence and full story are never shown on the public timeline."
              : "Your Tax ID is stored only as a keyed hash and its last 4 digits. It is never shown publicly."}
          </p>
        </aside>
      </div>
    </section>
  );
}
