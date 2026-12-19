"use client";

import { useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, Phone, ShieldCheck } from "lucide-react";
import type { SafeUser } from "@/lib/types";
import styles from "./report.module.css";

export function PhoneVerify({
  onVerified,
  demoPhone,
  heading = "Verify your phone number",
  intro = "Hospital reports need a verified phone number so officials know a real person is behind the story. Your number is never shown publicly.",
}: {
  onVerified: (user: SafeUser) => void;
  demoPhone?: string;
  heading?: string;
  intro?: string;
}) {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        demoCode?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "We could not send a code. Check the number and try again.");
        return;
      }
      setDemoCode(data.demoCode ?? "");
      setCode(data.demoCode ?? "");
      setStep("code");
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; user?: SafeUser };
      if (!res.ok || !data.user) {
        setError(data.error ?? "We could not verify that code. Try again.");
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
        <span className={styles.verifyIcon}>
          {step === "phone" ? <Phone size={21} aria-hidden="true" /> : <ShieldCheck size={21} aria-hidden="true" />}
        </span>
        <div>
          <h2 className={styles.verifyTitle}>{step === "phone" ? heading : "Enter your 6-digit code"}</h2>
          <p className={styles.verifyLead}>
            {step === "phone"
              ? intro
              : `We tied this step to ${phone}. In the real product, the code arrives by SMS.`}
          </p>
        </div>
      </div>

      {error && (
        <div className={styles.alert} role="alert">
          {error}
        </div>
      )}

      {step === "phone" ? (
        <form onSubmit={sendCode} className={styles.verifyForm}>
          <div className={styles.field}>
            <label htmlFor="otp-phone" className={styles.fieldLabel}>
              Mobile number
            </label>
            <div className={styles.phoneRow}>
              <div className={styles.inputWithIcon}>
                <Phone size={16} aria-hidden="true" />
                <input
                  id="otp-phone"
                  data-testid="phone-input"
                  className={styles.input}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="0803 000 1234"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btnPrimary" disabled={loading} data-testid="send-code-btn">
                {loading ? <Loader2 size={16} className="spin" aria-hidden="true" /> : null}
                {loading ? "Sending…" : "Send code"}
              </button>
            </div>
            <p className={styles.fieldHint}>Nigerian mobile numbers only. Standard format: 0803 000 1234.</p>
          </div>
          {demoPhone && (
            <div className={styles.demoBox}>
              <span>
                <strong>Demo tip:</strong> use Amina Yusuf&rsquo;s verified number to go straight to the form. Any other number shows the Tax ID check next.
              </span>
              <button type="button" className={styles.demoPhoneBtn} onClick={() => setPhone(demoPhone)}>
                Use {demoPhone}
              </button>
            </div>
          )}
        </form>
      ) : (
        <form onSubmit={verifyCode} className={styles.verifyForm}>
          <div className={styles.demoBox}>
            <div>
              <strong>Prototype mode: no SMS is sent.</strong>
              <div>Your demo code is shown here and filled in for you.</div>
            </div>
            <span className={styles.demoCode} data-testid="demo-code">
              {demoCode}
            </span>
          </div>
          <div className={styles.field}>
            <label htmlFor="otp-code" className={styles.fieldLabel}>
              One-time code
            </label>
            <input
              id="otp-code"
              data-testid="otp-input"
              className={`${styles.input} ${styles.otpInput}`}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="••••••"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              required
            />
          </div>
          <button type="submit" className="btn btnPrimary btnBlock" disabled={loading || code.length !== 6} data-testid="verify-otp-btn">
            {loading ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <CheckCircle2 size={16} aria-hidden="true" />}
            {loading ? "Verifying…" : "Verify phone and continue"}
          </button>
          <div className={styles.verifyFoot}>
            <button type="button" className={styles.textBtn} onClick={() => { setStep("phone"); setError(""); }}>
              <ArrowLeft size={14} aria-hidden="true" /> Change number
            </button>
            <button type="button" className={styles.textBtn} onClick={() => sendCode()} disabled={loading}>
              Send a new code
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
