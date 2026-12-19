import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOfficial } from "@/lib/auth";
import { getReportDetail } from "@/lib/queries";
import { ReportDetailClient } from "../../ReportDetailClient";
import styles from "../../dashboard.module.css";

export const dynamic = "force-dynamic";

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOfficial();
  const { id } = await params;
  const numericId = Number(id);
  const report = Number.isInteger(numericId) && numericId > 0 ? getReportDetail(numericId) : null;

  if (!report) {
    return (
      <div className={styles.notFound}>
        <span className="eyebrow">Not found</span>
        <h1>That report does not exist.</h1>
        <p>It may have been removed from the demo dataset, or the link is wrong.</p>
        <Link href="/dashboard" className="btn btnPrimary btnSm">
          <ArrowLeft size={15} aria-hidden="true" /> Back to queue
        </Link>
      </div>
    );
  }

  return <ReportDetailClient initialReport={report} />;
}
