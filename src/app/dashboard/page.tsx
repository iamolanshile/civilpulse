import { requireOfficial } from "@/lib/auth";
import { listDashboardReports } from "@/lib/queries";
import { DashboardClient, type DashboardView } from "./DashboardClient";

export const dynamic = "force-dynamic";

const ALLOWED_VIEWS: DashboardView[] = ["open", "all", "urgent", "hospital", "infrastructure", "resolved"];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const user = await requireOfficial();
  const params = await searchParams;
  const raw = typeof params.view === "string" ? params.view : "open";
  const initialView: DashboardView = ALLOWED_VIEWS.includes(raw as DashboardView)
    ? (raw as DashboardView)
    : "open";
  const reports = listDashboardReports();
  return <DashboardClient key={initialView} user={user} reports={reports} initialView={initialView} />;
}
