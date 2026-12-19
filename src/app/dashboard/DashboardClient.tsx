"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  ChevronRight,
  Clock,
  CopyCheck,
  Flame,
  HeartPulse,
  Inbox,
  Landmark,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
} from "lucide-react";
import { formatDate, formatDateTime, timeAgo, timeUntil } from "@/lib/format";
import { PRIORITY_LABELS, STATUS_LABELS } from "@/lib/labels";
import type { DashboardReport, Priority, ReportStatus, SafeUser } from "@/lib/types";
import styles from "./dashboard.module.css";

export type DashboardView = "open" | "all" | "urgent" | "hospital" | "infrastructure" | "resolved";

const OPEN_STATUSES: ReportStatus[] = ["received", "in_review", "assigned", "in_progress", "needs_info"];
const PRIORITY_WEIGHT: Record<Priority, number> = { critical: 4, high: 3, medium: 2, low: 1 };

const TABS: Array<{ view: DashboardView; label: string }> = [
  { view: "open", label: "Open queue" },
  { view: "urgent", label: "Critical & high" },
  { view: "hospital", label: "Hospitals" },
  { view: "infrastructure", label: "Infrastructure" },
  { view: "resolved", label: "Resolved" },
  { view: "all", label: "All reports" },
];

type SortKey = "priority" | "newest" | "oldest" | "sla";

function isOpen(status: ReportStatus): boolean {
  return OPEN_STATUSES.includes(status);
}

function displayName(name: string | null): string {
  if (!name) return "Officer";
  const parts = name.replace(/^(Engr\.|Dr\.|Mr\.|Mrs\.|Ms\.|Prof\.)\s*/i, "").split(/\s+/);
  return parts[0] || "Officer";
}

function InfraBars({ reports }: { reports: DashboardReport[] }) {
  const open = reports.filter((r) => isOpen(r.status));
  const counts = new Map<string, number>();
  for (const r of open) {
    if (!r.lga) continue;
    counts.set(r.lga, (counts.get(r.lga) ?? 0) + 1);
  }
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);
  const max = Math.max(1, ...rows.map(([, count]) => count));
  if (rows.length === 0) {
    return <p className={styles.helpText}>No open reports with an LGA yet.</p>;
  }
  return (
    <div className={styles.lgaRows}>
      {rows.map(([lga, count]) => (
        <div key={lga} className={styles.lgaRow}>
          <span>{lga}</span>
          <div className={styles.lgaTrack}>
            <div style={{ width: `${Math.max(8, Math.round((count / max) * 100))}%` }} />
          </div>
          <strong>{count}</strong>
        </div>
      ))}
    </div>
  );
}

function MixPanel({ reports }: { reports: DashboardReport[] }) {
  const open = reports.filter((r) => isOpen(r.status));
  const hospital = open.filter((r) => r.kind === "hospital").length;
  const infra = open.filter((r) => r.kind === "infrastructure").length;
  const total = Math.max(1, open.length);
  const hospitalPct = Math.round((hospital / total) * 100);
  const catCounts = new Map<string, number>();
  for (const r of open) catCounts.set(r.aiCategoryLabel, (catCounts.get(r.aiCategoryLabel) ?? 0) + 1);
  const cats = [...catCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);

  return (
    <div>
      <div className={styles.mixBar} aria-label={`${hospital} hospital and ${infra} infrastructure open reports`}>
        <div className={styles.mixHospital} style={{ width: `${(hospital / total) * 100}%` }} />
        <div className={styles.mixInfra} style={{ width: `${(infra / total) * 100}%` }} />
      </div>
      <div className={styles.mixLegend}>
        <div>
          <span className={`${styles.legendDot} ${styles.legendHospital}`} />
          <span>Hospital</span>
          <strong>{hospital}</strong>
        </div>
        <div>
          <span className={`${styles.legendDot} ${styles.legendInfra}`} />
          <span>Infrastructure</span>
          <strong>{infra}</strong>
        </div>
        <div>
          <span className={styles.legendPct}>{hospitalPct}% hospital</span>
        </div>
      </div>
      {cats.length > 0 && (
        <div className={styles.catList}>
          {cats.map(([label, count]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardClient({
  user,
  reports,
  initialView,
}: {
  user: SafeUser;
  reports: DashboardReport[];
  initialView: DashboardView;
}) {
  const [view, setView] = useState<DashboardView>(initialView);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("priority");
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const counts = useMemo(() => {
    const open = reports.filter((r) => isOpen(r.status));
    const urgent = open.filter((r) => r.priority === "critical" || r.priority === "high");
    const critical = open.filter((r) => r.priority === "critical");
    return {
      total: reports.length,
      open: open.length,
      urgent: urgent.length,
      critical: critical.length,
      hospital: open.filter((r) => r.kind === "hospital").length,
      infrastructure: open.filter((r) => r.kind === "infrastructure").length,
      resolved: reports.filter((r) => r.status === "resolved" || r.status === "closed").length,
      overdue: now == null ? null : open.filter((r) => new Date(r.slaDueAt).getTime() < now).length,
    };
  }, [reports, now]);

  const hospitalRatings = useMemo(
    () =>
      reports
        .filter((r) => r.kind === "hospital" && r.overallRating != null)
        .map((r) => r.overallRating as number),
    [reports],
  );
  const avgRating =
    hospitalRatings.length > 0
      ? Math.round((hospitalRatings.reduce((a, b) => a + b, 0) / hospitalRatings.length) * 10) / 10
      : null;

  const topCritical = reports.find((r) => r.priority === "critical" && isOpen(r.status));

  const filtered = useMemo(() => {
    let list = reports.filter((r) => {
      if (view === "open") return isOpen(r.status);
      if (view === "urgent") return isOpen(r.status) && (r.priority === "critical" || r.priority === "high");
      if (view === "hospital") return isOpen(r.status) && r.kind === "hospital";
      if (view === "infrastructure") return isOpen(r.status) && r.kind === "infrastructure";
      if (view === "resolved") return r.status === "resolved" || r.status === "closed";
      return true;
    });
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((r) =>
        [r.ref, r.assetName, r.lga, r.aiCategoryLabel, r.department, r.reporterLabel, r.narrativeExcerpt]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q)),
      );
    }
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sort === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sort === "oldest") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sort === "sla") return new Date(a.slaDueAt).getTime() - new Date(b.slaDueAt).getTime();
      return (
        b.priorityScore - a.priorityScore ||
        PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });
    return sorted;
  }, [reports, view, search, sort]);

  function selectView(next: DashboardView) {
    setView(next);
    document.getElementById("queue")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className={styles.client}>
      <div className={styles.pageHead}>
        <div>
          <span className={styles.pageKicker}>Overview · Service Delivery Command</span>
          <h1 className={styles.pageTitle}>
            Welcome back, <em>{displayName(user.name)}.</em>
          </h1>
          <p className={styles.pageLead}>
            Here is what needs attention across hospitals and public infrastructure. All records are sample data.
          </p>
        </div>
        <div className={styles.headActions}>
          <button type="button" className="btn btnPrimary btnSm" onClick={() => selectView("urgent")}>
            <Flame size={15} aria-hidden="true" /> Review urgent queue
          </button>
          <Link href="/track" className="btn btnGhost btnSm">
            Public tracking
          </Link>
        </div>
      </div>

      {topCritical && (
        <Link href={`/dashboard/reports/${topCritical.id}`} className={styles.criticalBanner}>
          <span className={styles.criticalIcon}><Flame size={17} aria-hidden="true" /></span>
          <div>
            <strong>
              {counts.critical} critical {counts.critical === 1 ? "report needs" : "reports need"} immediate attention
            </strong>
            <p>
              Top item: {topCritical.aiCategoryLabel} · {topCritical.assetName} — priority score {topCritical.priorityScore}.
              Target first response: {formatDateTime(topCritical.slaDueAt)}.
            </p>
          </div>
          <span className={styles.bannerLink}>
            Open top report <ArrowRight size={15} aria-hidden="true" />
          </span>
        </Link>
      )}

      <div className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiCardDark}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Open reports</span>
            <span className={styles.kpiIcon}><Inbox size={16} aria-hidden="true" /></span>
          </div>
          <div className={styles.kpiValue}>{counts.open}</div>
          <div className={styles.kpiHint}>
            {counts.critical} critical · {counts.overdue == null ? "checking SLA" : `${counts.overdue} overdue`}
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Urgent &amp; open</span>
            <span className={styles.kpiIcon}><Flame size={16} aria-hidden="true" /></span>
          </div>
          <div className={styles.kpiValue}>{counts.urgent}</div>
          <div className={styles.kpiHint}>Critical or high priority, not yet resolved</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Resolved</span>
            <span className={styles.kpiIcon}><ShieldCheck size={16} aria-hidden="true" /></span>
          </div>
          <div className={styles.kpiValue}>{counts.resolved}</div>
          <div className={styles.kpiHint}>Closed with a public resolution note</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Avg. hospital rating</span>
            <span className={styles.kpiIcon}><Star size={16} aria-hidden="true" /></span>
          </div>
          <div className={styles.kpiValue}>
            {avgRating == null ? "—" : avgRating.toFixed(1)}
            {avgRating != null && <small>/5</small>}
          </div>
          <div className={styles.kpiHint}>From {hospitalRatings.length} sample hospital reports</div>
        </div>
      </div>

      <div className={styles.dashboardGrid}>
        <section className={`${styles.panel} ${styles.queuePanel}`} id="queue" aria-label="Priority queue">
          <div className={styles.panelHead}>
            <div>
              <h2>Priority queue</h2>
              <p>Sorted by AI priority score. Open a report to inspect evidence, checks and official updates.</p>
            </div>
            <span className={styles.panelMeta}>{filtered.length} of {reports.length} reports</span>
          </div>

          <div className={styles.queueControls}>
            <div className={styles.tabs} role="tablist" aria-label="Queue filters">
              {TABS.map((tab) => (
                <button
                  key={tab.view}
                  type="button"
                  role="tab"
                  aria-selected={view === tab.view}
                  className={`${styles.tab}${view === tab.view ? ` ${styles.tabActive}` : ""}`}
                  onClick={() => setView(tab.view)}
                >
                  {tab.label}
                  {tab.view === "open" && <span className={styles.tabCount}>{counts.open}</span>}
                  {tab.view === "urgent" && <span className={styles.tabCount}>{counts.urgent}</span>}
                </button>
              ))}
            </div>
            <div className={styles.searchWrap}>
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                className={styles.searchInput}
                placeholder="Search ref, asset, LGA, category…"
                aria-label="Search reports"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className={styles.sortWrap}>
              <SlidersHorizontal size={14} aria-hidden="true" />
              <select
                className={styles.sortSelect}
                aria-label="Sort reports"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              >
                <option value="priority">Sort: Priority score</option>
                <option value="sla">Sort: SLA deadline</option>
                <option value="newest">Sort: Newest first</option>
                <option value="oldest">Sort: Oldest first</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className={styles.emptyState}>
              <span><Inbox size={22} aria-hidden="true" /></span>
              <strong>No reports match these filters.</strong>
              <p>Try another tab or clear the search box.</p>
            </div>
          ) : (
            <ul className={styles.queueList}>
              {filtered.map((r) => {
                const open = isOpen(r.status);
                const due = open && now != null ? timeUntil(r.slaDueAt) : null;
                return (
                  <li key={r.id}>
                    <Link
                      href={`/dashboard/reports/${r.id}`}
                      className={styles.queueItem}
                      data-priority={r.priority}
                      data-testid={`queue-item-${r.ref}`}
                    >
                      <div className={styles.queueScore}>
                        <strong>{r.priorityScore}</strong>
                        <span>score</span>
                      </div>
                      <div className={styles.queueMain}>
                        <div className={styles.queueTop}>
                          <span className="pill" data-priority={r.priority}>{PRIORITY_LABELS[r.priority]}</span>
                          <span className={styles.queueKind}>
                            {r.kind === "hospital" ? <HeartPulse size={12} aria-hidden="true" /> : <Landmark size={12} aria-hidden="true" />}
                            {r.kind === "hospital" ? "Hospital" : "Infrastructure"}
                          </span>
                          <span className={styles.queueRef}>{r.ref}</span>
                        </div>
                        <h3>
                          {r.kind === "hospital"
                            ? `${r.aiCategoryLabel} · ${r.department ?? "Hospital visit"}`
                            : `${r.aiCategoryLabel} · ${r.assetName}`}
                        </h3>
                        <p>
                          {r.kind === "hospital"
                            ? `${r.assetName}${r.lga ? ` · ${r.lga}` : ""}`
                            : `${r.assetName}${r.lga ? ` · ${r.lga} LGA` : ""}`}
                        </p>
                        <div className={styles.queueMeta}>
                          <span>
                            {r.reporterVerified === "tax" ? <ShieldCheck size={12} aria-hidden="true" /> : <Phone size={12} aria-hidden="true" />}
                            {r.reporterVerified === "tax" ? "Tax ID verified" : "Phone verified"}
                          </span>
                          {r.evidenceCount > 0 && (
                            <span><Camera size={12} aria-hidden="true" /> {r.evidenceCount} evidence</span>
                          )}
                          {r.flags.includes("possible_duplicate") && (
                            <span><CopyCheck size={12} aria-hidden="true" /> Possible duplicate</span>
                          )}
                          {r.flags.includes("low_detail") && <span>Low detail</span>}
                          <span>{timeAgo(r.createdAt)}</span>
                        </div>
                      </div>
                      <div className={styles.queueSide}>
                        <span className="statusPill" data-status={r.status}>{STATUS_LABELS[r.status]}</span>
                        {open && due ? (
                          <span className={`${styles.slaChip}${due.overdue ? ` ${styles.slaOverdue}` : ""}`}>
                            <Clock size={12} aria-hidden="true" /> {due.text}
                          </span>
                        ) : open ? (
                          <span className={styles.slaChip}>
                            <Clock size={12} aria-hidden="true" /> Due {formatDate(r.slaDueAt)}
                          </span>
                        ) : (
                          r.resolvedAt && <span className={styles.slaChip}>Resolved {formatDate(r.resolvedAt)}</span>
                        )}
                        <ChevronRight size={17} className={styles.queueChevron} aria-hidden="true" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className={styles.insightsCol}>
          <section className={styles.panel} aria-label="Open reports by LGA">
            <div className={styles.panelHead}>
              <div>
                <h2>Pulse by LGA</h2>
                <p>Open reports by local government area.</p>
              </div>
            </div>
            <InfraBars reports={reports} />
          </section>

          <section className={styles.panel} aria-label="Report mix">
            <div className={styles.panelHead}>
              <div>
                <h2>Mix of open reports</h2>
                <p>Where the current workload sits.</p>
              </div>
            </div>
            <MixPanel reports={reports} />
          </section>

          <section className={styles.panel} aria-label="How scoring works">
            <div className={styles.panelHead}>
              <div>
                <h2>How scoring works</h2>
              </div>
            </div>
            <p className={styles.helpText}>
              The score combines ratings or severity, urgent language, verification and evidence. Possible duplicates
              and spam signals lower it. True emergencies keep a safety floor.
            </p>
            <Link href="/blueprint#ai" className={styles.inlineLink}>
              <Sparkles size={14} aria-hidden="true" /> Read the AI blueprint <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
