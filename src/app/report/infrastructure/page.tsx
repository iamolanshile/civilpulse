import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ReportIntro } from "@/components/ReportIntro";
import { InfraReportForm } from "@/components/InfraReportForm";
import styles from "@/components/report.module.css";

export const metadata: Metadata = {
  title: "Report public infrastructure",
  description:
    "Tax ID verified Kwara citizens can report roads, drainage, water, streetlights, schools and public buildings, with evidence and public tracking.",
};

export default function InfrastructureReportPage() {
  return (
    <>
      <SiteHeader variant="app" />
      <main id="main" className={styles.page}>
        <ReportIntro kind="infrastructure" />
        <div className={`container ${styles.formContainer}`}>
          <InfraReportForm />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
