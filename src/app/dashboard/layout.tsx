import type { ReactNode } from "react";
import type { Metadata } from "next";
import { requireOfficial } from "@/lib/auth";
import { DashboardShell } from "./DashboardShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Government dashboard",
  description: "Review, prioritise, assign and resolve verified CivicPulse reports.",
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireOfficial();
  return <DashboardShell user={user}>{children}</DashboardShell>;
}
