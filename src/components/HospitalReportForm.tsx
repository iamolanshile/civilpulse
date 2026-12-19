"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
  LogOut,
  Send,
  ShieldCheck,
} from "lucide-react";
import { TaxVerifyCard } from "./TaxVerifyCard";
import { EvidenceUploader, type LocalEvidence } from "./EvidenceUploader";
import { StarRating } from "./StarRating";
import { ReportSuccess, type SubmitSuccess } from "./ReportSuccess";
import {
  CATEGORY_LABELS,
  HOSPITAL_CATEGORY_KEYS,
  HOSPITAL_DEPARTMENTS,
  KWARA_LGAS,
  REPORTER_TYPES,
} from "@/lib/labels";
import { formatDate, todayInLagos } from "@/lib/format";
import type { HospitalRatings, SafeUser } from "@/lib/types";
import styles from "./report.module.css";

const REMI_SLUG = "senator-oluremi-tinubu-hospital";
const REMI_NAME = "Senator Oluremi Tinubu Hospital";
const EMPTY_RATINGS: HospitalRatings = {
  professionalism: 0,
  cleanliness: 0,
  waitingTime: 0,
  facilityCondition: 0,
};

const STEP_LABELS = ["Your visit", "Ratings & story", "Review & send"];

const DIMENSIONS: Array<{ key: keyof HospitalRatings; label: string }> = [
  { key: "professionalism", label: "Staff professionalism & courtesy" },
  { key: "cleanliness", label: "Cleanliness & hygiene" },
  { key: "waitingTime", label: "Waiting time" },
  { key: "facilityCondition", label: "Facility condition & equipment" },
];

export function HospitalReportForm() {
  const [sessionLoading, setSessionLoading] = useState(true);
  const [user, setUser] = useState<SafeUser | null>(null);

  const [step, setStep] = useState(1);
  const [facilitySlug, setFacilitySlug] = useState(REMI_SLUG);
  const [otherName, setOtherName] = useState("");
  const [otherLga, setOtherLga] = useState("");
  const [department, setDepartment] = useState("");
  const [reporterType, setReporterType] = useState("patient");
  const [visitDate, setVisitDate] = useState(() => todayInLagos());
  const [overall, setOverall] = useState(0);
  const [ratings, setRatings] = useState<HospitalRatings>(EMPTY_RATINGS);
  const [wouldRecommend, setWouldRecommend] = useState<boolean | null>(null);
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

  function validateVisit(): string[] {
    const next: string[] = [];
    if (facilitySlug === "other") {
      if (otherName.trim().length < 3) next.push("Enter the name of the public hospital you visited.");
      if (!otherLga) next.push("Choose the LGA of the hospital.");
    }
    if (!department) next.push("Choose the department or unit you visited.");
    if (!REPORTER_TYPES.some((r) => r.value === reporterType)) next.push("Tell us if you were a patient, visitor or caregiver.");
    if (!visitDate) next.push("Choose the date of your visit.");
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) next.push("Enter a valid visit date.");
    else if (visitDate > today) next.push("The visit date cannot be in the future.");
    return next;
  }

  function validateStory(): string[] {
    const next: string[] = [];
    if (overall < 1) next.push("Give an overall star rating for the visit.");
    if (DIMENSIONS.some((d) => ratings[d.key] < 1)) next.push("Rate professionalism, cleanliness, waiting time and facility condition.");
    if (wouldRecommend === null) next.push("Tell us if you would recommend this hospital.");
    if (!issueCategory) next.push("Choose the main area of concern.");
    if (narrative.trim().length < 25) next.push("Describe what happened in at least 25 characters.");
    if (narrative.length > 2000) next.push("Keep your story under 2,000 characters.");
    return next;
  }

  function goNext() {
    const found = step === 1 ? validateVisit() : validateStory();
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
    focusTop();
  }

  function resetForm() {
    evidence.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setSuccess(null);
    setStep(1);
    setFacilitySlug(REMI_SLUG);
    setOtherName("");
    setOtherLga("");
    setDepartment("");
    setReporterType("patient");
    setVisitDate(todayInLagos());
    setOverall(0);
    setRatings(EMPTY_RATINGS);
    setWouldRecommend(null);
    setIssueCategory("");
    setNarrative("");
    setEvidence([]);
    setConsent(false);
    setErrors([]);
    focusTop();
  }

  async function submitReport() {
    const found = [...validateVisit(), ...validateStory()];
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
          kind: "hospital",
          facilitySlug,
          assetName: facilitySlug === "other" ? otherName.trim() : undefined,
          lga: facilitySlug === "other" ? otherLga : undefined,
          department,
          reporterType,
          visitDate,
          overallRating: overall,
          ratings,
          wouldRecommend,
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
        setErrors([data.error ?? "Your session expired. Sign in with your Tax ID again, then send the report."]);
        focusTop();
        return;
      }
      if (data.code === "TAX_REQUIRED") {
        setUser((u) => (u ? { ...u, taxVerified: false } : u));
        setErrors([data.error ?? "Sign in with your verified Kwara Tax ID before sending a report."]);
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
        <ReportSuccess kind="hospital" result={success} onReset={resetForm} />
      </div>
    );
  }

  if (!user || !user.taxVerified) {
    return (
      <div className={styles.gateWrap}>
        <TaxVerifyCard onVerified={(u) => { setUser(u); setErrors([]); }} />
        <p className={styles.gateNote}>
          Your Tax ID is used only to sign in and identify you to officials. It is never shown publicly. Prototype
          mode: no real tax record is checked.
        </p>
      </div>
    );
  }

  const facilityLabel = facilitySlug === "other" ? otherName.trim() || "Another public hospital" : REMI_NAME;
  const lgaLabel = facilitySlug === "other" ? otherLga : "Ilorin West";
  const reporterLabel = REPORTER_TYPES.find((r) => r.value === reporterType)?.label ?? "Hospital user";

  return (
    <div className={styles.formWrap}>
      <div className={styles.sessionBar}>
        <div className={styles.sessionInfo}>
          <ShieldCheck size={16} aria-hidden="true" />
          <span>{user.name ? `Verified as ${user.name}` : "Verified citizen"}</span>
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
              <h2 className={styles.formTitle}>Tell us about your visit.</h2>
              <p className={styles.formLead}>
                Start with where and when. If you visited another public hospital, choose &ldquo;Another public
                hospital&rdquo; and add its LGA.
              </p>
            </div>
            <div className={styles.formBody}>
              <div className={styles.field}>
                <label htmlFor="facility" className={styles.fieldLabel}>Hospital</label>
                <select
                  id="facility"
                  data-testid="facility-select"
                  className={styles.select}
                  value={facilitySlug}
                  onChange={(e) => setFacilitySlug(e.target.value)}
                >
                  <option value={REMI_SLUG}>Senator Oluremi Tinubu Hospital (Remi Tinubu Hospital), GRA Ilorin</option>
                  <option value="other">Another public hospital in Kwara</option>
                </select>
                <p className={styles.fieldHint}>
                  {facilitySlug === REMI_SLUG
                    ? "114-bed specialist hospital · GRA, Ilorin West LGA."
                    : "The prototype only pre-registers the new hospital. Add the other hospital’s name and LGA."}
                </p>
              </div>

              {facilitySlug === "other" && (
                <div className={styles.row2}>
                  <div className={styles.field}>
                    <label htmlFor="other-hospital-name" className={styles.fieldLabel}>Hospital name</label>
                    <input
                      id="other-hospital-name"
                      className={styles.input}
                      type="text"
                      placeholder="e.g. General Hospital, Offa"
                      value={otherName}
                      onChange={(e) => setOtherName(e.target.value)}
                      maxLength={120}
                    />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="other-hospital-lga" className={styles.fieldLabel}>LGA</label>
                    <select
                      id="other-hospital-lga"
                      className={styles.select}
                      value={otherLga}
                      onChange={(e) => setOtherLga(e.target.value)}
                    >
                      <option value="">Choose an LGA</option>
                      {KWARA_LGAS.map((lga) => (
                        <option key={lga} value={lga}>{lga}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className={styles.row2}>
                <div className={styles.field}>
                  <label htmlFor="department" className={styles.fieldLabel}>Department or unit</label>
                  <select
                    id="department"
                    data-testid="department-select"
                    className={styles.select}
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  >
                    <option value="">Choose a department</option>
                    {HOSPITAL_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="visit-date" className={styles.fieldLabel}>Date of visit</label>
                  <input
                    id="visit-date"
                    data-testid="visit-date"
                    className={styles.input}
                    type="date"
                    max={today}
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>You were a…</span>
                <div className={styles.segmented} role="group" aria-label="Reporter type">
                  {REPORTER_TYPES.map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      className={`${styles.segment}${reporterType === r.value ? ` ${styles.segmentActive}` : ""}`}
                      aria-pressed={reporterType === r.value}
                      onClick={() => setReporterType(r.value)}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <p className={styles.fieldHint}>We never show your name, Tax ID or full story on the public timeline.</p>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className={styles.formHead}>
              <h2 className={styles.formTitle}>Rate what mattered. Tell us what happened.</h2>
              <p className={styles.formLead}>
                Tap the stars for each area. Then describe the visit in your own words — specific details help officials
                act.
              </p>
            </div>
            <div className={styles.formBody}>
              <div className={styles.ratingBlock}>
                <div className={styles.ratingOverall}>
                  <div className={styles.ratingOverallText}>
                    <strong>Overall experience</strong>
                    <span>How would you rate the visit overall?</span>
                  </div>
                  <StarRating value={overall} onChange={setOverall} size={25} label="Overall experience" />
                </div>
                <div className={styles.ratingRows}>
                  {DIMENSIONS.map((d) => (
                    <div key={d.key} className={styles.ratingRow}>
                      <span className={styles.ratingLabel}>{d.label}</span>
                      <StarRating
                        value={ratings[d.key]}
                        onChange={(v) => setRatings((prev) => ({ ...prev, [d.key]: v }))}
                        size={21}
                        label={d.label}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>Would you recommend this hospital?</span>
                <div className={`${styles.segmented} ${styles.segmentedTwo}`} role="group" aria-label="Would you recommend this hospital?">
                  <button
                    type="button"
                    className={`${styles.segment}${wouldRecommend === true ? ` ${styles.segmentActive}` : ""}`}
                    aria-pressed={wouldRecommend === true}
                    onClick={() => setWouldRecommend(true)}
                  >
                    Yes, I would
                  </button>
                  <button
                    type="button"
                    className={`${styles.segment}${wouldRecommend === false ? ` ${styles.segmentActive}` : ""}`}
                    aria-pressed={wouldRecommend === false}
                    onClick={() => setWouldRecommend(false)}
                  >
                    No, not yet
                  </button>
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="issue-category" className={styles.fieldLabel}>Main area of concern</label>
                <select
                  id="issue-category"
                  data-testid="category-select"
                  className={styles.select}
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                >
                  <option value="">Choose the closest area</option>
                  {HOSPITAL_CATEGORY_KEYS.map((key) => (
                    <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>
                  ))}
                </select>
                <p className={styles.fieldHint}>Pick the closest match. The AI may re-categorise if your story clearly points elsewhere.</p>
              </div>

              <div className={styles.field}>
                <label htmlFor="narrative" className={styles.fieldLabel}>
                  <span>What happened?</span>
                  <span className={`${styles.counter}${narrative.length > 2000 ? ` ${styles.counterWarn}` : ""}`}>{narrative.length}/2000</span>
                </label>
                <textarea
                  id="narrative"
                  data-testid="narrative"
                  className={styles.textarea}
                  placeholder="What happened? When? Who was involved? What would have helped?"
                  value={narrative}
                  onChange={(e) => setNarrative(e.target.value)}
                  maxLength={2000}
                  aria-describedby="narrative-hint"
                />
                <p id="narrative-hint" className={styles.fieldHint}>
                  At least 25 characters. Please do not include the names of individual staff or other patients.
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
                Once sent, it gets a tracking code and goes into the demo government queue for review. You can still
                sign out before sending.
              </p>
            </div>
            <div className={styles.formBody}>
              <div className={styles.reviewGrid}>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Hospital</span>
                  <span className={styles.reviewValue}>{facilityLabel}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Department</span>
                  <span className={styles.reviewValue}>{department}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Visit date</span>
                  <span className={styles.reviewValue}>{formatDate(`${visitDate}T12:00:00+01:00`)}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>You were a</span>
                  <span className={styles.reviewValue}>{reporterLabel} · {lgaLabel}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Overall rating</span>
                  <span className={styles.reviewStarsRow}><StarRating value={overall} size={17} /></span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Would recommend</span>
                  <span className={styles.reviewValue}>{wouldRecommend ? "Yes" : "No, not yet"}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Main area</span>
                  <span className={styles.reviewValue}>{CATEGORY_LABELS[issueCategory] ?? issueCategory}</span>
                </div>
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Evidence</span>
                  <span className={styles.reviewValue}>{evidence.length === 0 ? "None attached" : `${evidence.length} file${evidence.length > 1 ? "s" : ""} attached`}</span>
                </div>
                <div className={`${styles.reviewItem} ${styles.reviewItemWide}`}>
                  <span className={styles.reviewLabel}>Your ratings</span>
                  <div className={styles.reviewStarsRow}>
                    {DIMENSIONS.map((d) => (
                      <div key={d.key}>
                        <span>{d.label.split(" & ")[0].replace("Staff ", "")}</span>
                        <StarRating value={ratings[d.key]} size={14} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className={`${styles.reviewItem} ${styles.reviewItemWide}`}>
                  <span className={styles.reviewLabel}>Your story</span>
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
                  I confirm this report is a truthful account of my experience. I understand that AI triage is an
                  assistive first read, that a person must review it, and that officials may reply on the public
                  tracking page.
                </span>
              </label>

              <div className={styles.formNote}>
                <Info size={15} aria-hidden="true" />
                <span>This is a hackathon prototype. No message is sent to a real hospital or government office.</span>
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
            <button type="button" className="btn btnPrimary" onClick={goNext} data-testid="next-step-btn">
              {step === 1 ? "Continue to ratings" : "Review report"} <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
          {step === 3 && (
            <button
              type="button"
              className="btn btnPrimary"
              onClick={submitReport}
              disabled={submitting}
              data-testid="submit-report-btn"
            >
              {submitting ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
              {submitting ? "Sending report…" : "Send hospital report"}
            </button>
          )}
        </div>
      </div>

      {step === 2 && (
        <p className={styles.gateNote}>
          <CheckCircle2 size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} aria-hidden="true" />
          Evidence is optional. Reports without evidence are still accepted and triaged.
        </p>
      )}
    </div>
  );
}
