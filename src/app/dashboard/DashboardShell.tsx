"use client";

import { Suspense, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  CircleCheck,
  ExternalLink,
  FileText,
  Flame,
  HeartPulse,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { initials } from "@/lib/format";
import type { SafeUser } from "@/lib/types";
import styles from "./dashboard.module.css";

const VIEWS = ["open", "urgent", "hospital", "infrastructure", "resolved", "all"];

function ShellInner({ user, children }: { user: SafeUser; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawView = searchParams.get("view") ?? "open";
  const view = VIEWS.includes(rawView) ? rawView : "open";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const onDashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/reports");

  const navItems = [
    {
      href: "/dashboard",
      label: "Overview & queue",
      Icon: LayoutDashboard,
      active: onDashboard && (view === "open" || view === "all"),
    },
    {
      href: "/dashboard?view=urgent",
      label: "Critical & high",
      Icon: Flame,
      active: onDashboard && view === "urgent",
    },
    {
      href: "/dashboard?view=hospital",
      label: "Hospitals",
      Icon: HeartPulse,
      active: onDashboard && view === "hospital",
    },
    {
      href: "/dashboard?view=infrastructure",
      label: "Infrastructure",
      Icon: Landmark,
      active: onDashboard && view === "infrastructure",
    },
    {
      href: "/dashboard?view=resolved",
      label: "Resolved",
      Icon: CircleCheck,
      active: onDashboard && view === "resolved",
    },
  ];

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Sign out even if the network call fails; the session expires on its own.
    } finally {
      router.push("/official");
      router.refresh();
    }
  }

  return (
    <div className={styles.shell}>
      {mobileOpen && (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`${styles.sidebar}${mobileOpen ? ` ${styles.sidebarOpen}` : ""}`} aria-label="Dashboard sidebar">
        <div className={styles.sideTop}>
          <Logo light />
          <button
            type="button"
            className={styles.sideClose}
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
        <div className={styles.workspacePill}>
          <ShieldCheck size={13} aria-hidden="true" /> Government workspace
        </div>

        <nav className={styles.sideNav} aria-label="Dashboard navigation">
          <span className={styles.navLabel}>Workspace</span>
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`${styles.navLink}${item.active ? ` ${styles.navLinkActive}` : ""}`}
              onClick={() => setMobileOpen(false)}
            >
              <item.Icon size={17} aria-hidden="true" /> {item.label}
            </Link>
          ))}

          <span className={styles.navLabel}>Public site</span>
          <Link href="/" className={styles.navLink} onClick={() => setMobileOpen(false)}>
            <ArrowUpRight size={17} aria-hidden="true" /> Public home
          </Link>
          <Link href="/track" className={styles.navLink} onClick={() => setMobileOpen(false)}>
            <Search size={17} aria-hidden="true" /> Track a report
          </Link>
          <Link href="/blueprint" className={styles.navLink} onClick={() => setMobileOpen(false)}>
            <FileText size={17} aria-hidden="true" /> Solution blueprint
          </Link>
        </nav>

        <div className={styles.sideBottom}>
          <div className={styles.sideNote}>
            <strong>Demo workspace · sample data</strong>
            Every report, name and official action here is test data for the hackathon prototype.
          </div>
          <div className={styles.sideUser}>
            <span className={styles.avatar} aria-hidden="true">{initials(user.name)}</span>
            <div className={styles.userMeta}>
              <strong>{user.name ?? "Official"}</strong>
              <span>{user.title ?? "Service delivery officer"}</span>
            </div>
            <button
              type="button"
              className={styles.logoutBtn}
              onClick={logout}
              disabled={loggingOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <button
            type="button"
            className={styles.menuBtn}
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={20} />
          </button>
          <div className={styles.topbarTitle}>
            <span>Service Delivery Command</span>
            <small>Official workspace · Prototype</small>
          </div>
          <div className={styles.topbarRight}>
            <span className={styles.demoChip}>
              <span className="dot dotLive" aria-hidden="true" /> Demo data
            </span>
            <Link href="/" className={styles.publicLink}>
              Public site <ExternalLink size={13} aria-hidden="true" />
            </Link>
          </div>
        </header>
        <main id="main" className={styles.content}>
          {children}
        </main>
      </div>
    </div>
  );
}

export function DashboardShell({ user, children }: { user: SafeUser; children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className={styles.shellFallback}>
          <div className={styles.sessionLoading}>
            <ShieldCheck size={17} aria-hidden="true" /> Loading workspace…
          </div>
        </div>
      }
    >
      <ShellInner user={user}>{children}</ShellInner>
    </Suspense>
  );
}
