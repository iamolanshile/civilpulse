"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, FlaskConical, Menu, X } from "lucide-react";
import { Logo } from "./Logo";
import styles from "./site.module.css";

const NAV = [
  { href: "/#hospital", label: "Hospital spotlight" },
  { href: "/#how", label: "How it works" },
  { href: "/#ai", label: "AI triage" },
  { href: "/#government", label: "For government" },
  { href: "/blueprint", label: "Blueprint" },
];

export function SiteHeader({ variant = "public" }: { variant?: "public" | "app" }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className={styles.headerWrap}>
      <div className={styles.demoBar}>
        <div className={`container ${styles.demoBarInner}`}>
          <FlaskConical size={14} aria-hidden="true" />
          <span>
            <strong>Hackathon prototype</strong> · AI triage runs locally. SMS and Tax ID checks are simulated.
          </span>
          <Link href="/blueprint" className={styles.demoBarLink}>
            Read the blueprint <ArrowUpRight size={12} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <Logo />
          {variant === "public" && (
            <nav className={styles.nav} aria-label="Main navigation">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`${styles.navLink}${pathname === item.href ? ` ${styles.navLinkActive}` : ""}`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
          <div className={styles.headerActions}>
            <Link href="/track" className={styles.loginLink}>
              Track a report
            </Link>
            <Link href="/official" className={styles.loginLink}>
              Official login
            </Link>
            {variant === "public" ? (
              <>
                <Link href="/report/hospital" className={`btn btnPrimary btnSm ${styles.headerCta}`}>
                  Report now <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className={styles.menuBtn}
                  aria-label={open ? "Close menu" : "Open menu"}
                  aria-expanded={open}
                  onClick={() => setOpen((v) => !v)}
                >
                  {open ? <X size={20} /> : <Menu size={20} />}
                </button>
              </>
            ) : null}
          </div>
        </div>
        {variant === "public" && open && (
          <div className={styles.mobileMenu}>
            <div className={`container ${styles.mobileMenuInner}`}>
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className={styles.mobileNavLink} onClick={() => setOpen(false)}>
                  {item.label}
                </Link>
              ))}
              <div className={styles.mobileActions}>
                <Link href="/report/hospital" className="btn btnPrimary btnBlock" onClick={() => setOpen(false)}>
                  Report a hospital experience
                </Link>
                <Link href="/report/infrastructure" className="btn btnGhost btnBlock" onClick={() => setOpen(false)}>
                  Report infrastructure
                </Link>
                <Link href="/official" className="btn btnGhost btnBlock" onClick={() => setOpen(false)}>
                  Official dashboard
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
