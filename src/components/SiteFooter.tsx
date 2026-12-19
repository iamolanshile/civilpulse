import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "./Logo";
import { DEMO_DISCLAIMER } from "@/lib/demo";
import styles from "./site.module.css";

const SOURCES = [
  {
    href: "https://von.gov.ng/vp-shettima-commissions-114-bed-hospital-in-ilorin/",
    label: "Voice of Nigeria · hospital commissioning",
  },
  {
    href: "https://www.tvcnews.tv/shettima-commissions-senator-oluremi-tinubu-hospital-in-kwara/",
    label: "TVC News · GRA, Ilorin site",
  },
  {
    href: "https://punchng.com/2027-shettima-woos-kwara-voters-with-n883bn-road-deals",
    label: "Punch · MRI, CT and X-ray equipment",
  },
  {
    href: "https://irs.kw.gov.ng/my-tax-and-i-on-tin-krin-and-revenue-management-system-of-kw-irs",
    label: "KW-IRS · TIN explainer (10 digits)",
  },
  {
    href: "https://join.kwara.ai/hackathon",
    label: "Kwara AI Summit 2.0 · AI Hackathon",
  },
];

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.footerTop}>
          <div className={styles.footerBrand}>
            <Logo light />
            <p className={styles.footerMission}>
              Public money builds public services. Verified voices should shape how they are run.
            </p>
            <p className={styles.footerNote}>{DEMO_DISCLAIMER}</p>
          </div>
          <div className={styles.footerCols}>
            <div className={styles.footerCol}>
              <h3 className={styles.footerColTitle}>Platform</h3>
              <ul>
                <li><Link href="/report/hospital">Report a hospital experience</Link></li>
                <li><Link href="/report/infrastructure">Report infrastructure</Link></li>
                <li><Link href="/track">Track a report</Link></li>
                <li><Link href="/blueprint">Solution blueprint</Link></li>
                <li><Link href="/blueprint#roadmap">Roadmap</Link></li>
              </ul>
            </div>
            <div className={styles.footerCol}>
              <h3 className={styles.footerColTitle}>Government demo</h3>
              <ul>
                <li><Link href="/official">Official login</Link></li>
                <li><Link href="/dashboard">Priority dashboard</Link></li>
                <li><Link href="/blueprint#security">Security &amp; privacy</Link></li>
                <li><Link href="/blueprint#architecture">Architecture</Link></li>
              </ul>
              <div className={styles.footerDemoBox}>
                Demo official: <strong>official@kwara.gov.ng</strong>
                <br />
                Password: <strong>CivicPulse2026!</strong>
              </div>
            </div>
            <div className={styles.footerCol}>
              <h3 className={styles.footerColTitle}>Sources &amp; context</h3>
              <ul>
                {SOURCES.map((source) => (
                  <li key={source.href}>
                    <a href={source.href} target="_blank" rel="noreferrer noopener">
                      {source.label} <ArrowUpRight size={12} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div className={styles.footerBottom}>
          <span>© 2026 CivicPulse AI · Built for Kwara AI Summit 2.0</span>
          <span>Independent prototype · Not an official government portal</span>
        </div>
      </div>
    </footer>
  );
}
