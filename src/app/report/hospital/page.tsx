import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ReportIntro } from "@/components/ReportIntro";
import { HospitalReportForm } from "@/components/HospitalReportForm";
import styles from "@/components/report.module.css";

export const metadata: Metadata = {
  title: "Report a hospital experience",
  description:
    "Share verified feedback on care, staff professionalism, cleanliness, waiting time and facilities at Senator Oluremi Tinubu Hospital and other public hospitals in Kwara.",
};

export default function HospitalReportPage() {
  return (
    <>
      <SiteHeader variant="app" />
      <main id="main" className={styles.page}>
        <ReportIntro kind="hospital" />
        <div className={`container ${styles.formContainer}`}>
          <HospitalReportForm />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
