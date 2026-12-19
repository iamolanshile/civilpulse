"use client";

import { useState } from "react";
import { Info, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { DEMO_TAX_RECORDS } from "@/lib/demo";
import { normalizeName } from "@/lib/format";
import type { SafeUser } from "@/lib/types";
import styles from "./report.module.css";

export function TaxVerifyCard({
  user,
  onVerified,
}: {
  user: SafeUser;
  onVerified: (user: SafeUser) => void;
}) {
  const matched = DEMO_TAX_RECORDS.find(
    (r) => Boolean(user.name) && normalizeName(user.name ?? "") === normalizeName(r.fullName),
  );
  const [fullName, setFullName] = useState(user.name ?? matched?.fullName ?? "");
  const [taxId, setTaxId] = useState(matched?.taxId ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function useIdentity(record: (typeof DEMO_TAX_RECORDS)[number]) {
    setFullName(record.fullName);
    setTaxId(record.taxId);
    setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const digits = taxId.replace(/\D/g, "");
    if (!/^\d{10}$/.test(digits)) {
      setError("Enter a valid 10-digit Tax ID. Remove spaces and letters.");
      return;
    }
    if (fullName.trim().length < 3) {
      setError("Enter your full name as it appears on your tax record.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/tax/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taxId: digits, fullName: fullName.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; user?: SafeUser };
      if (!res.ok || !data.user) {
        setError(data.error ?? "We could not verify that Tax ID. Check it and try again.");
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
          <h2 className={styles.verifyTitle}>Verify your Kwara Tax ID</h2>
          <p className={styles.verifyLead}>
            Infrastructure reports need a verified Tax ID so the record is tied to a real taxpayer. This prototype uses
            a <strong>simulated registry</strong> with the test identities below. No live KW-IRS or NRS record is checked.
          </p>
        </div>
      </div>

      {error && (
        <div className={`${styles.alert} ${styles.formAlert}`} role="alert">
          {error}
        </div>
      )}

      <span className={styles.sectionLabel}>Demo identities · simulated registry</span>
      <div className={styles.demoList}>
        {DEMO_TAX_RECORDS.map((record) => (
          <div key={record.taxId} className={styles.demoIdentity}>
            <div>
              <strong>{record.fullName}</strong>
              <span>
                TIN <code>{record.taxId}</code> · {record.lga} LGA
              </span>
            </div>
            <button type="button" className={styles.miniBtn} onClick={() => useIdentity(record)}>
              Use this identity
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={submit} className={styles.verifyForm}>
        <div className={styles.field}>
          <label htmlFor="tax-full-name" className={styles.fieldLabel}>Full name (as on tax record)</label>
          <input
            id="tax-full-name"
            data-testid="tax-name-input"
            className={styles.input}
            type="text"
            autoComplete="name"
            placeholder="e.g. Amina Yusuf"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            maxLength={100}
            required
          />
        </div>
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
            10 digits, as issued by the Kwara State Internal Revenue Service. The demo accepts only the identities above.
          </p>
        </div>
        <button type="submit" className="btn btnPrimary btnBlock" disabled={loading} data-testid="verify-tax-btn">
          {loading ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <ShieldCheck size={16} aria-hidden="true" />}
          {loading ? "Checking registry…" : "Verify Tax ID and continue"}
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
