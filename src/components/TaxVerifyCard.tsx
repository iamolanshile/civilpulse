"use client";

import { useState } from "react";
import { Info, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { DEMO_TAX_RECORDS } from "@/lib/demo";
import type { SafeUser } from "@/lib/types";
import styles from "./report.module.css";

export function TaxVerifyCard({
  onVerified,
}: {
  onVerified: (user: SafeUser) => void;
}) {
  const [taxId, setTaxId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const digits = taxId.replace(/\D/g, "");
    if (!/^\d{10}$/.test(digits)) {
      setError("Enter a valid 10-digit Tax ID. Remove spaces and letters.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/tax/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taxId: digits }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; user?: SafeUser };
      if (!res.ok || !data.user) {
        setError(data.error ?? "We could not sign you in with that Tax ID. Check it and try again.");
        return;
      }
      onVerified(data.user);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.verifyCard}>
      <div className={styles.verifyHead}>
        <span className={styles.verifyIcon}><KeyRound size={21} aria-hidden="true" /></span>
        <div>
          <h2 className={styles.verifyTitle}>Sign in with your Kwara Tax ID</h2>
          <p className={styles.verifyLead}>
            Enter your 10-digit Tax ID to sign in and report infrastructure. No phone number is needed. This prototype
            uses a <strong>simulated registry</strong> with the test Tax IDs below. No live KW-IRS or NRS record is
            checked.
          </p>
        </div>
      </div>

      {error && (
        <div className={`${styles.alert} ${styles.formAlert}`} role="alert">
          {error}
        </div>
      )}

      <span className={styles.sectionLabel}>Demo Tax IDs · simulated registry</span>
      <div className={styles.demoList}>
        {DEMO_TAX_RECORDS.map((record) => (
          <div key={record.taxId} className={styles.demoIdentity}>
            <div>
              <strong>{record.fullName}</strong>
              <span>
                TIN <code>{record.taxId}</code> · {record.lga} LGA
              </span>
            </div>
            <button type="button" className={styles.miniBtn} onClick={() => { setTaxId(record.taxId); setError(""); }}>
              Use this Tax ID
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={submit} className={styles.verifyForm}>
        <div className={styles.field}>
          <label htmlFor="tax-id" className={styles.fieldLabel}>
            <span>Kwara Tax ID (TIN)</span>
            <span className={styles.optional}>10 digits</span>
          </label>
          <input
            id="tax-id"
            data-testid="tax-id-input"
            className={styles.input}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="2045187301"
            value={taxId}
            onChange={(e) => setTaxId(e.target.value.replace(/\D/g, "").slice(0, 10))}
            maxLength={10}
            required
          />
          <p className={styles.fieldHint}>
            10 digits, as issued by the Kwara State Internal Revenue Service. The demo accepts only the Tax IDs above.
          </p>
        </div>
        <button type="submit" className="btn btnPrimary btnBlock" disabled={loading} data-testid="verify-tax-btn">
          {loading ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <ShieldCheck size={16} aria-hidden="true" />}
          {loading ? "Checking registry…" : "Sign in with Tax ID"}
        </button>
      </form>

      <div className={styles.infoNote} style={{ marginTop: 14 }}>
        <Info size={14} aria-hidden="true" />
        <span>
          In production, this step calls the approved KW-IRS / NRS verification API with the citizen&rsquo;s consent.
          CivicPulse stores only a keyed hash and the last 4 digits of the Tax ID, never the raw number.
        </span>
      </div>
    </div>
  );
}
