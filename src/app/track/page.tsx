import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { TrackLookup } from "./TrackLookup";
import styles from "./track.module.css";

export const metadata: Metadata = {
  title: "Track a report",
  description:
    "Follow a CivicPulse report from receipt and AI triage to assignment and resolution on a public timeline.",
};

export default function TrackPage() {
  return (
    <>
      <SiteHeader variant="app" />
      <main id="main" className={styles.page}>
        <section className={styles.lookupHero}>
          <div className="container">
            <span className="eyebrow">Public tracking</span>
            <h1 className={styles.lookupTitle}>
              Follow a report from receipt to <em>resolution.</em>
            </h1>
            <p className={styles.lookupLead}>
              Enter the tracking code you received after sending a report. You will see the current status, the
              responsible desk and every public update — without exposing private details.
            </p>
          </div>
        </section>
        <div className={`container ${styles.lookupBody}`}>
          <TrackLookup />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
