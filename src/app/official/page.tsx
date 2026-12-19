import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getCurrentUser } from "@/lib/auth";
import { OfficialLogin } from "./OfficialLogin";
import styles from "./official.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official sign in",
  description: "Sign in to the CivicPulse AI government workspace to review, assign and resolve verified reports.",
};

export default async function OfficialPage() {
  const user = await getCurrentUser();
  if (user?.role === "official") redirect("/dashboard");

  return (
    <>
      <SiteHeader variant="app" />
      <main id="main" className={styles.page}>
        <OfficialLogin />
      </main>
      <SiteFooter />
    </>
  );
}
