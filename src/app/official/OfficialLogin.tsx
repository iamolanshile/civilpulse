"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import { DEMO_OFFICIAL } from "@/lib/demo";
import styles from "./official.module.css";

const POINTS = [
  {
    icon: BarChart3,
    title: "One queue, ranked by risk",
    text: "Critical reports rise to the top with the AI reasons, reporter verification and evidence beside them.",
  },
  {
    icon: Clock,
    title: "Deadline and ownership on every item",
    text: "Assign each report to a desk and see which ones are close to, or past, their first-response target.",
  },
  {
    icon: ShieldCheck,
    title: "Public accountability by default",
    text: "Every status change posts an update on the reporter's tracking page. No hidden spreadsheets.",
  },
];

export function OfficialLogin() {
  const router = useRouter();
  const [email, setEmail] = useState(DEMO_OFFICIAL.email);
  const [password, setPassword] = useState(DEMO_OFFICIAL.password);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!email.trim() || !password) {
      setError("Enter your official email and password.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-official", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Email or password is incorrect.");
        return;
      }
      setInfo("Signed in. Opening your workspace…");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`container ${styles.grid}`}>
      <section className={styles.copy}>
        <span className="eyebrow">Government workspace</span>
        <h1 className={styles.title}>
          See what needs attention <em>first.</em>
        </h1>
        <p className={styles.lead}>
          The CivicPulse official workspace turns verified citizen and patient reports into a ranked, time-bound
          action list for Kwara&rsquo;s service delivery teams.
        </p>
        <ul className={styles.points}>
          {POINTS.map((point) => (
            <li key={point.title}>
              <span className={styles.pointIcon}><point.icon size={17} aria-hidden="true" /></span>
              <div>
                <strong>{point.title}</strong>
                <p>{point.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <Link href="/blueprint#dashboard" className={styles.copyLink}>
          Read the dashboard blueprint <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <p className={styles.copyNote}>Demo workspace · all reports and official actions use sample data.</p>
      </section>

      <section className={styles.loginCard} aria-label="Official sign in">
        <div className={styles.cardHead}>
          <span className={styles.cardIcon}><LockKeyhole size={21} aria-hidden="true" /></span>
          <div>
            <h2 className={styles.cardTitle}>Official sign in</h2>
            <p className={styles.cardLead}>
              Use a government-issued account. This prototype has one demo official account, pre-filled below.
            </p>
          </div>
        </div>

        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        {info && (
          <div className={styles.info} role="status">
            {info}
          </div>
        )}

        <form onSubmit={submit} className={styles.form}>
          <div className={styles.field}>
            <label htmlFor="official-email" className={styles.label}>Official email</label>
            <input
              id="official-email"
              data-testid="official-email"
              className={styles.input}
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@kwara.gov.ng"
              required
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="official-password" className={styles.label}>Password</label>
            <div className={styles.passwordWrap}>
              <input
                id="official-password"
                data-testid="official-password"
                className={styles.input}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                className={styles.eyeBtn}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <button type="submit" className={`btn btnPrimary btnBlock ${styles.submitBtn}`} disabled={loading} data-testid="official-login-btn">
            {loading ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <LogIn size={16} aria-hidden="true" />}
            {loading ? "Signing in…" : "Sign in to dashboard"}
          </button>
        </form>

        <div className={styles.demoBox}>
          <div>
            <strong>Demo official account</strong>
            <div className={styles.demoCreds}>
              <code>{DEMO_OFFICIAL.email}</code>
              <code>{DEMO_OFFICIAL.password}</code>
            </div>
          </div>
          <button
            type="button"
            className={styles.demoBtn}
            onClick={() => {
              setEmail(DEMO_OFFICIAL.email);
              setPassword(DEMO_OFFICIAL.password);
              setError("");
            }}
          >
            Use demo account
          </button>
        </div>

        <p className={styles.privacy}>
          <LockKeyhole size={13} aria-hidden="true" /> Protected by role-based access. Only accounts with the official
          role can open the dashboard or change a report. Session cookies are HTTP-only.
        </p>
      </section>
    </div>
  );
}
