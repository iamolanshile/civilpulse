"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  HeartPulse,
  Landmark,
  LockKeyhole,
  MapPin,
  Search,
  ShieldCheck,
} from "lucide-react";
import { SAMPLE_TRACKING_REFS } from "@/lib/demo";
import styles from "./track.module.css";

const FEATURES = [
  {
    icon: Clock,
    title: "Live status",
    text: "See whether a report is received, assigned, in progress, waiting for information or resolved.",
  },
  {
    icon: ShieldCheck,
    title: "Official updates",
    text: "Read the public messages posted by the desk handling the report, with dates and times.",
  },
  {
    icon: MapPin,
    title: "Responsible desk",
    text: "Know which government office owns the next step and how long the first response should take.",
  },
  {
    icon: LockKeyhole,
    title: "Private by design",
    text: "Tracking never shows your name, phone number, evidence or full story. Only status and public updates.",
  },
];

export function TrackLookup() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  function go(value: string) {
    const ref = value.trim().toUpperCase();
    if (!/^CP-[A-Z0-9]{6}$/.test(ref)) {
      setError("Enter a tracking code in the format CP-XXXXXX, for example CP-7K2M9A.");
      return;
    }
    setError("");
    router.push(`/track/${ref}`);
  }

  return (
    <div className={styles.lookupWrap}>
      <form
        className={styles.lookupCard}
        onSubmit={(e) => {
          e.preventDefault();
          go(code);
        }}
      >
        <label htmlFor="track-code" className={styles.lookupLabel}>Tracking code</label>
        <div className={styles.lookupRow}>
          <div className={styles.lookupInputWrap}>
            <Search size={17} aria-hidden="true" />
            <input
              id="track-code"
              data-testid="track-input"
              className={styles.lookupInput}
              type="text"
              placeholder="CP-7K2M9A"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 9))}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-describedby={error ? "track-error" : undefined}
            />
          </div>
          <button type="submit" className="btn btnPrimary" data-testid="track-submit-btn">
            Track report <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        {error && <p id="track-error" className={styles.lookupError} role="alert">{error}</p>}

        <div className={styles.sampleRow}>
          <span>Or open a sample report:</span>
          <div className={styles.sampleButtons}>
            {SAMPLE_TRACKING_REFS.map((sample) => (
              <button key={sample.ref} type="button" className={styles.sampleBtn} onClick={() => go(sample.ref)}>
                <span>{sample.label}</span>
                <code>{sample.ref}</code>
              </button>
            ))}
          </div>
        </div>
        <p className={styles.lookupNote}>
          Demo note: all reports in this prototype are sample data. Your tracking code is shown after you send a report.
        </p>
      </form>

      <div className={styles.featureGrid}>
        {FEATURES.map((feature) => (
          <div key={feature.title} className={styles.featureCard}>
            <span className={styles.featureIcon}><feature.icon size={18} aria-hidden="true" /></span>
            <strong>{feature.title}</strong>
            <p>{feature.text}</p>
          </div>
        ))}
      </div>

      <div className={styles.lookupCta}>
        <span>Do you have something new to report?</span>
        <div>
          <Link href="/report/hospital" className="btn btnPrimary btnSm">
            <HeartPulse size={15} aria-hidden="true" /> Hospital experience
          </Link>
          <Link href="/report/infrastructure" className="btn btnGhost btnSm">
            <Landmark size={15} aria-hidden="true" /> Infrastructure <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
