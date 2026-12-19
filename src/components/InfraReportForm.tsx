"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Info,
  Loader2,
  LogOut,
  Send,
  ShieldCheck,
} from "lucide-react";
import { PhoneVerify } from "./PhoneVerify";
import { TaxVerifyCard } from "./TaxVerifyCard";
import { EvidenceUploader, type LocalEvidence } from "./EvidenceUploader";
import { ReportSuccess, type SubmitSuccess } from "./ReportSuccess";
import {
  CATEGORY_LABELS,
  INFRA_CATEGORY_KEYS,
  INFRA_TYPES,
  KWARA_LGAS,
  SEVERITIES,
} from "@/lib/labels";
import { formatDate, todayInLagos } from "@/lib/format";
import type { SafeUser } from "@/lib/types";
import styles from "./report.module.css";

const STEP_LABELS = ["Asset & location", "Issue & story", "Review & send"];
const DEMO_PHONE = "08030001234";

export function InfraReportForm() {
  const [sessionLoading, setSessionLoading] = useState(true);
  const [user, setUser] = useState<SafeUser | null>(null);

  const [step, setStep] = useState(1);
  const [assetType, setAssetType] = useState("");
  const [assetName, setAssetName] = useState("");
  const [lga, setLga] = useState("");
  const [locationDetail, setLocationDetail] = useState("");
  const [severity, setSeverity] = useState("moderate");
  const [observedDate, setObservedDate] = useState(() => todayInLagos());
  const [issueCategory, setIssueCategory] = useState("");
  const [narrative, setNarrative] = useState("");
  const [evidence, setEvidence] = useState<LocalEvidence[]>([]);
  const [consent, setConsent] = useState(false);

  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<SubmitSuccess | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const today = todayInLagos();

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { user?: SafeUser | null }) => {
        if (active) setUser(data.user ?? null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setSessionLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (success) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [success]);

  function focusTop() {
    window.setTimeout(() => {
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  }

  function validateAsset(): string[] {
    const next: string[] = [];
    if (!INFRA_TYPES.some((t) => t.value === assetType)) next.push("Choose the type of public asset.");
    if (assetName.trim().length < 3) next.push("Enter the name of the road, facility or public asset.");
    if (!KWARA_LGAS.includes(lga as (typeof KWARA_LGAS)[number])) next.push("Choose the LGA where you saw the problem.");
    if (locationDetail.trim().length < 3) next.push("Add a street, landmark or community so officials can find the asset.");
    if (!SEVERITIES.some((s) => s.value === severity)) next.push("Choose how serious the problem is.");
    if (!observedDate) next.push("Choose the date you observed the problem.");
    else if (observedDate > today) next.push("The date observed cannot be in the future.");
    return next;
  }

  function validateStory(): string[] {
    const next: string[] = [];
    if (!INFRA_CATEGORY_KEYS.includes(issueCategory as (typeof INFRA_CATEGORY_KEYS)[number])) next.push("Choose the main issue.");
    if (narrative.trim().length < 25) next.push("Describe what you saw in at least 25 characters.");
    if (narrative.length > 2000) next.push("Keep your report under 2,000 characters.");
    return next;
  }

  function goNext() {
    const found = step === 1 ? validateAsset() : validateStory();
    if (found.length > 0) {
      setErrors(found);
      focusTop();
      return;
    }
    setErrors([]);
    setStep((s) => Math.min(3, s + 1));
    focusTop();
  }

  function goBack() {
    setErrors([]);
    setStep((s) => Math.max(1, s - 1));
    focusTop();
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    setUser(null);
    setErrors([]);
    setStep(1);
    focusTop();
  }

  function resetForm() {
    evidence.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setSuccess(null);
    setStep(1);
    setAssetType("");
    setAssetName("");
    setLga("");
    setLocationDetail("");
    setSeverity("moderate");
    setObservedDate(todayInLagos());
    setIssueCategory("");
    setNarrative("");
    setEvidence([]);
    setConsent(false);
    setErrors([]);
    focusTop();
  }

  async function submitReport() {
    const found = [...validateAsset(), ...validateStory()];
    if (!consent) found.push("Tick the confirmation box before sending your report.");
    if (found.length > 0) {
      setErrors(found);
      focusTop();
      return;
    }
    setErrors([]);
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "infrastructure",
          assetName: assetName.trim(),
          assetType,
          lga,
          locationDetail: locationDetail.trim(),
          severity,
          observedDate,
          issueCategory,
          narrative: narrative.trim(),
          evidence: evidence.map((item) => ({
            kind: item.kind,
            originalName: item.originalName,
            mimeType: item.mimeType,
            sizeBytes: item.sizeBytes,
            dataUrl: item.dataUrl,
            width: item.width,
            height: item.height,
            brightness: item.brightness,
            sharpness: item.sharpness,
            dHash: item.dHash,
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        ref?: string;
        ai?: SubmitSuccess["ai"];
      };
      if (res.status === 401) {
        setUser(null);
        setErrors([data.error ?? "Your session expired. Verify your phone and Tax ID again."]);
        focusTop();
        return;
      }
      if (data.code === "TAX_REQUIRED") {
        setUser((u) => (u ? { ...u, taxVerified: false } : u));
        setErrors([data.error ?? "Verify your Tax ID before sending an infrastructure report."]);
        focusTop();
        return;
      }
      if (!res.ok || !data.ref || !data.ai) {
        setErrors([data.error ?? "We could not save the report. Please try again."]);
        focusTop();
        return;
      }
      setSuccess({ ref: data.ref, ai: data.ai });
    } catch {
      setErrors(["Network problem. Check your connection and try again."]);
      focusTop();
    } finally {
      setSubmitting(false);
    }
  }

  if (sessionLoading) {
    return (
      <div className={styles.gateWrap}>
        <div className={styles.sessionLoading}>
          <Loader2 size={17} className="spin" aria-hidden="true" /> Checking your verification…
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className={styles.formWrap}>
        <ReportSuccess kind="infrastructure" result={success} onReset={resetForm} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className={styles.gateWrap}>
        <PhoneVerify
          onVerified={(u) => { setUser(u); setErrors([]); }}
          demoPhone={DEMO_PHONE}
          heading="First, verify your phone number"
          intro="Infrastructure reports need a verified phone and a Kwara Tax ID. Start with your phone. For the fastest demo, use Amina Yusuf's verified number below. To see the Tax ID check, use any other number and pick a demo identity."
        />
        <p className={styles.gateNote}>
          Prototype mode: no SMS is sent. The demo code appears on screen after you tap &ldquo;Send code&rdquo;.
        </p>
      </div>
    );
  }

  if (!user.taxVerified) {
    return (
      <div className={styles.gateWrap}>
        <TaxVerifyCard user={user} onVerified={(u) => { setUser(u); setErrors([]); }} />
        <p className={styles.gateNote}>
          Phone verified as •••• {user.phoneLast4 ?? "••••"}. Your Tax ID is only used for verification and is never
          shown publicly.
        </p>
      </div>
    );
  }

  const typeLabel = INFRA_TYPES.find((t) => t.value === assetType)?.label ?? assetType;
  const severityLabel = SEVERITIES.find((s) => s.value === severity)?.label ?? severity;

  return (
    <div className={styles.formWrap}>
      <div className={styles.sessionBar}>
        <div className={styles.sessionInfo}>
          <ShieldCheck size={16} aria-hidden="true" />
          <span>{user.name ?? "Verified citizen"}</span>
          <span className={styles.sessionTag}>Phone verified</span>
          <span className={styles.sessionTag}>Tax ID •••• {user.taxIdLast4 ?? "••••"}</span>
        </div>
        <button type="button" className={styles.signOutBtn} onClick={signOut}>
          <LogOut size={12} style={{ display: "inline", marginRight: 4, verticalAlign: "-1px" }} aria-hidden="true" />
          Sign out
        </button>
      </div>

      <div className={styles.formCard} ref={topRef}>
        <ol className={styles.stepper} aria-label="Report progress">
          {STEP_LABELS.map((label, index) => {
            const n = index + 1;
            const active = step === n;
            const done = step > n;
            return (
              <li key={label} style={{ flex: 1, minWidth: 0, display: "flex" }}>
                <button
                  type="button"
                  className={`${styles.stepperItem}${active ? ` ${styles.stepperActive}` : ""}${done ? ` ${styles.stepperDone}` : ""}`}
                  onClick={() => { if (done) { setStep(n); setErrors([]); focusTop(); } }}
                  disabled={!done}
                  aria-current={active ? "step" : undefined}
                  style={{ width: "100%" }}
                >
                  <span className={styles.stepCircle}>{done ? "✓" : n}</span>
                  <span>{label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {errors.length > 0 && (
          <div className={`${styles.alert} ${styles.formAlert}`} role="alert">
            <div>
              {errors.slice(0, 4).map((err) => (
                <div key={err}>• {err}</div>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <>
            <div className={styles.formHead}>
              <h2 className={styles.formTitle}>What did you see, and where?</h2>
              <p className={styles.formLead}>
                Be specific enough for an engineer or inspection team to find the asset without calling you first.
              </p>
            </div>
            <div className={styles.formBody}>
              <div className={styles.row2}>
                <div className={styles.field}>
                  <label htmlFor="asset-type" className={styles.fieldLabel}>Type of public asset</label>
                  <select
                    id="asset-type"
                    data-testid="asset-type-select"
                    className={styles.select}
                    value={assetType}
                    onChange={(e) => {
                      const value = e.target.value;
                      setAssetType(value);
                      const found = INFRA_TYPES.find((t) => t.value === value);
                      if (found) setIssueCategory(found.category);
                    }}
                  >
                    <option value="">Choose a type</option>
                    {INFRA_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="asset-lga" className={styles.fieldLabel}>LGA</label>
                  <select
                    id="asset-lga"
                    data-testid="asset-lga-select"
                    className={styles.select}
                    value={lga}
                    onChange={(e) => setLga(e.target.value)}
                  >
                    <option value="">Choose an LGA</option>
                    {KWARA_LGAS.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="asset-name" className={styles.fieldLabel}>Name of the road, facility or asset</label>
                <input
                  id="asset-name"
                  data-testid="asset-name-input"
                  className={styles.input}
                  type="text"
                  placeholder="e.g. Asa Dam Road culvert"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  maxLength={120}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="location-detail" className={styles.fieldLabel}>Nearest landmark, street or community</label>
                <input
                  id="location-detail"
                  data-testid="location-detail-input"
                  className={styles.input}
                  type="text"
                  placeholder="e.g. Near Challenge junction, Asa Dam Road, Ilorin"
                  value={locationDetail}
                  onChange={(e) => setLocationDetail(e.target.value)}
                  maxLength={160}
                />
                <p className={styles.fieldHint}>A landmark helps the response team find the exact spot, especially on a long road.</p>
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>How serious is it?</span>
                <div className={styles.severityGrid} role="group" aria-label="Severity">
                  {SEVERITIES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      className={`${styles.severityOption}${severity === s.value ? ` ${styles.severityActive}` : ""}`}
                      aria-pressed={severity === s.value}
                      onClick={() => setSeverity(s.value)}
                    >
                      <strong>{s.label}</strong>
                      <span>{s.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.field} style={{ maxWidth: 280 }}>
                <label htmlFor="observed-date" className={styles.fieldLabel}>Date observed</label>
                <input
                  id="observed-date"
                  data-testid="observed-date"
                  className={styles.input}
                  type="date"
                  max={today}
                  value={observedDate}
                  onChange={(e) => setObservedDate(e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className={styles.formHead}>
              <h2 className={styles.formTitle}>What is wrong, and how does it affect people?</h2>
              <p className={styles.formLead}>
                Describe the problem in your own words. Then add a photo or short clip if it is safe to take one.
              </p>
            </div>
            <div className={styles.formBody}>
              <div className={styles.field}>
                <label htmlFor="infra-category" className={styles.fieldLabel}>Main issue</label>
                <select
                  id="infra-category"
                  data-testid="infra-category-select"
                  className={styles.select}
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                >
                  <option value="">Choose the closest issue</option>
                  {INFRA_CATEGORY_KEYS.map((key) => (
                    <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>
                  ))}
                </select>
                <p className={styles.fieldHint}>The AI may re-categorise if your story clearly points to a different kind of issue.</p>
              </div>

              <div className={styles.field}>
                <label htmlFor="infra-narrative" className={styles.fieldLabel}>
                  <span>What did you see?</span>
                  <span className={`${styles.counter}${narrative.length > 2000 ? ` ${styles.counterWarn}` : ""}`}>{narrative.length}/2000</span>
                </label>
                <textarea
                  id="infra-narrative"
                  data-testid="infra-narrative"
                  className={styles.textarea}
                  placeholder="What is wrong? How long has it been like this? Who is affected? Has anyone reported or responded before?"
                  value={narrative}
                  onChange={(e) => setNarrative(e.target.value)}
                  maxLength={2000}
                  aria-describedby="infra-narrative-hint"
                />
                <p id="infra-narrative-hint" className={styles.fieldHint}>
                  At least 25 characters. Include how long it has been like this if you know. Do not put yourself at risk to take a photo.
                </p>
              </div>

              <EvidenceUploader items={evidence} onChange={setEvidence} />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className={styles.formHead}>
              <h2 className={styles.formTitle}>Check your report before sending.</h2>
              <p className={styles.formLead}>
                Your verified Tax ID and phone number travel with this report. The public timeline will show status and
                official updates only.
              </p>
            </div>
            <div className={styles.formBody}>
              <div className={styles.reviewGrid}>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Asset</span>
                  <span className={styles.reviewValue}>{assetName}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Type</span>
                  <span className={styles.reviewValue}>{typeLabel}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Location</span>
                  <span className={styles.reviewValue}>{locationDetail} · {lga} LGA</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Severity</span>
                  <span className={styles.reviewValue}>{severityLabel}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Date observed</span>
                  <span className={styles.reviewValue}>{formatDate(`${observedDate}T12:00:00+01:00`)}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Main issue</span>
                  <span className={styles.reviewValue}>{CATEGORY_LABELS[issueCategory] ?? issueCategory}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Evidence</span>
                  <span className={styles.reviewValue}>{evidence.length === 0 ? "None attached" : `${evidence.length} file${evidence.length > 1 ? "s" : ""} attached`}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Reported by</span>
                  <span className={styles.reviewValue}>Tax ID verified citizen</span>
                </div>
                <div className={`${styles.reviewItem} ${styles.reviewItemWide}`}>
                  <span className={styles.reviewLabel}>Your report</span>
                  <p className={styles.reviewNarrative}>{narrative.trim()}</p>
                </div>
              </div>

              <label className={styles.consent}>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>
                  I confirm this is a truthful report of what I observed. I understand the Tax ID check is simulated in
                  this prototype, that AI triage is an assistive first read, and that I may be contacted on my verified
                  phone for follow-up.
                </span>
              </label>

              <div className={styles.formNote}>
                <Info size={15} aria-hidden="true" />
                <span>This is a hackathon prototype. No message is sent to a real government office.</span>
              </div>
            </div>
          </>
        )}

        <div className={`${styles.formActions}${step === 1 ? ` ${styles.formActionsEnd}` : ""}`}>
          {step > 1 && (
            <button type="button" className="btn btnGhost" onClick={goBack} disabled={submitting}>
              <ArrowLeft size={16} aria-hidden="true" /> Back
            </button>
          )}
          {step < 3 && (
            <button type="button" className="btn btnPrimary" onClick={goNext} data-testid="infra-next-step-btn">
              {step === 1 ? "Continue to the issue" : "Review report"} <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
          {step === 3 && (
            <button
              type="button"
              className="btn btnPrimary"
              onClick={submitReport}
              disabled={submitting}
              data-testid="infra-submit-report-btn"
            >
              {submitting ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
              {submitting ? "Sending report…" : "Send infrastructure report"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
