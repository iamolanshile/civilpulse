import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getTrackedReport } from "@/lib/queries";
import { TrackView } from "../TrackView";
import styles from "../track.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Report tracking",
  description: "Follow a CivicPulse report on its public timeline.",
};

export default async function TrackReportPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const report = getTrackedReport(decodeURIComponent(ref));

  if (!report) {
    return (
      <>
        <SiteHeader variant="app" />
        <main id="main" className={styles.page}>
          <section className={styles.lookupHero}>
            <div className="container">
              <Link href="/track" className={styles.backLink}>
                <ArrowLeft size={14} aria-hidden="true" /> Back to tracking
              </Link>
              <span className="eyebrow">Not found</span>
              <h1 className={styles.lookupTitle}>
                We could not find that <em>tracking code.</em>
              </h1>
              <p className={styles.lookupLead}>
                Check the code on your receipt. It looks like <strong>CP-7K2M9A</strong> — two letters, a dash and six
                characters. Sample reports are available on the tracking page.
              </p>
              <div style={{ marginTop: 24 }}>
                <Link href="/track" className="btn btnPrimary">
                  <Search size={16} aria-hidden="true" /> Try another code
                </Link>
              </div>
            </div>
          </section>
        </main>
        <SiteFooter />
      </>
    );
  }

  return (
    <>
      <SiteHeader variant="app" />
      <main id="main" className={styles.page}>
        <TrackView report={report} />
      </main>
      <SiteFooter />
    </>
  );
}
