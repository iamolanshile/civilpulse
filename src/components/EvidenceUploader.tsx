"use client";

import { useId, useRef, useState } from "react";
import { Camera, Image as ImageIcon, Loader2, LockKeyhole, Trash2, Upload, Video } from "lucide-react";
import type { EvidenceKind, ImageQuality } from "@/lib/types";
import styles from "./report.module.css";

export interface LocalEvidence {
  kind: EvidenceKind;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  width: number | null;
  height: number | null;
  brightness: number | null;
  sharpness: number | null;
  dHash: string | null;
  previewUrl: string;
  localQuality: ImageQuality | null;
}

const MAX_FILES = 3;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 9 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function quickQuality(brightness: number, sharpness: number): ImageQuality {
  if (brightness < 25 || brightness > 235 || sharpness < 18) return "poor";
  if (brightness < 45 || brightness > 225 || sharpness < 35) return "fair";
  return "good";
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(blob);
  });
}

function loadImageFile(file: File): Promise<{ img: HTMLImageElement; url: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not open image"));
    };
    img.src = url;
  });
}

function toHex64(bits: string): string {
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4).padEnd(4, "0"), 2).toString(16);
  }
  return hex.padStart(16, "0").slice(0, 16);
}

async function analyzeImage(file: File): Promise<LocalEvidence> {
  const { img, url } = await loadImageFile(file);
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) {
    URL.revokeObjectURL(url);
    throw new Error("Image has no size");
  }
  const scale = Math.min(1, 1280 / Math.max(iw, ih));
  const tw = Math.max(1, Math.round(iw * scale));
  const th = Math.max(1, Math.round(ih * scale));

  const canvas = document.createElement("canvas");
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, tw, th);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, tw, th);
  URL.revokeObjectURL(url);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.78));
  if (!blob) throw new Error("Could not compress image");
  if (blob.size > MAX_IMAGE_BYTES) throw new Error("Compressed image is still larger than 5 MB");

  // Brightness + sharpness from a 128×128 grayscale copy
  const stat = document.createElement("canvas");
  stat.width = 128;
  stat.height = 128;
  const sctx = stat.getContext("2d", { willReadFrequently: true });
  let brightness = 128;
  let sharpness = 50;
  if (sctx) {
    sctx.drawImage(img, 0, 0, 128, 128);
    const data = sctx.getImageData(0, 0, 128, 128).data;
    const gray = new Float32Array(128 * 128);
    let sum = 0;
    for (let i = 0; i < 128 * 128; i += 1) {
      const g = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
      gray[i] = g;
      sum += g;
    }
    brightness = Math.round(sum / (128 * 128));
    let sumLap = 0;
    let sumSq = 0;
    let count = 0;
    for (let y = 1; y < 127; y += 1) {
      for (let x = 1; x < 127; x += 1) {
        const i = y * 128 + x;
        const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - 128] - gray[i + 128];
        sumLap += lap;
        sumSq += lap * lap;
        count += 1;
      }
    }
    const variance = sumSq / count - (sumLap / count) ** 2;
    sharpness = Math.round(Math.min(100, Math.max(0, Math.sqrt(Math.max(0, variance)) * 2)));
  }

  // Difference hash (dHash) for near-duplicate detection later
  const dcanvas = document.createElement("canvas");
  dcanvas.width = 9;
  dcanvas.height = 8;
  const dctx = dcanvas.getContext("2d", { willReadFrequently: true });
  let dHash: string | null = null;
  if (dctx) {
    dctx.drawImage(img, 0, 0, 9, 8);
    const data = dctx.getImageData(0, 0, 9, 8).data;
    let bits = "";
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 8; x += 1) {
        const l = 0.299 * data[(y * 9 + x) * 4] + 0.587 * data[(y * 9 + x) * 4 + 1] + 0.114 * data[(y * 9 + x) * 4 + 2];
        const r = 0.299 * data[(y * 9 + x + 1) * 4] + 0.587 * data[(y * 9 + x + 1) * 4 + 1] + 0.114 * data[(y * 9 + x + 1) * 4 + 2];
        bits += l > r ? "1" : "0";
      }
    }
    dHash = toHex64(bits);
  }

  const dataUrl = await blobToDataUrl(blob);
  return {
    kind: "image",
    originalName: file.name || "photo.jpg",
    mimeType: "image/jpeg",
    sizeBytes: blob.size,
    dataUrl,
    width: tw,
    height: th,
    brightness,
    sharpness,
    dHash,
    previewUrl: URL.createObjectURL(blob),
    localQuality: quickQuality(brightness, sharpness),
  };
}

async function analyzeVideo(file: File): Promise<LocalEvidence> {
  const mime = VIDEO_TYPES.includes(file.type) ? file.type : "video/mp4";
  if (file.size > MAX_VIDEO_BYTES) throw new Error("Short clips must be 5 MB or smaller.");
  const dataUrl = await blobToDataUrl(file);
  const previewUrl = URL.createObjectURL(file);

  // Try to read dimensions; not essential, so failure is ignored.
  const dims = await new Promise<{ w: number | null; h: number | null }>((resolve) => {
    const v = document.createElement("video");
    let done = false;
    const finish = (w: number | null, h: number | null) => {
      if (done) return;
      done = true;
      resolve({ w, h });
    };
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = () => finish(v.videoWidth || null, v.videoHeight || null);
    v.onerror = () => finish(null, null);
    window.setTimeout(() => finish(null, null), 2500);
    v.src = previewUrl;
  });

  return {
    kind: "video",
    originalName: file.name || "clip.mp4",
    mimeType: mime,
    sizeBytes: file.size,
    dataUrl,
    width: dims.w,
    height: dims.h,
    brightness: null,
    sharpness: null,
    dHash: null,
    previewUrl,
    localQuality: null,
  };
}

export function EvidenceUploader({
  items,
  onChange,
}: {
  items: LocalEvidence[];
  onChange: (items: LocalEvidence[]) => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setError("");
    const files = Array.from(fileList);
    const remaining = MAX_FILES - items.length;
    if (remaining <= 0) {
      setError("You can attach up to 3 files. Remove one first.");
      return;
    }
    if (files.length > remaining) {
      setError(`You can attach up to 3 files. Adding the first ${remaining} only.`);
    }
    setProcessing(true);
    const added: LocalEvidence[] = [];
    const errors: string[] = [];
    try {
      for (const file of files.slice(0, remaining)) {
        try {
          if (IMAGE_TYPES.includes(file.type)) {
            if (file.size > 25 * 1024 * 1024) {
              errors.push(`${file.name} is larger than 25 MB.`);
              continue;
            }
            added.push(await analyzeImage(file));
          } else if (VIDEO_TYPES.includes(file.type)) {
            added.push(await analyzeVideo(file));
          } else {
            errors.push(`${file.name}: use JPG, PNG, WebP, MP4, WebM or MOV.`);
          }
        } catch (err) {
          errors.push(`${file.name}: ${err instanceof Error ? err.message : "could not be processed."}`);
        }
      }
      const next = [...items, ...added];
      const total = next.reduce((sum, item) => sum + item.sizeBytes, 0);
      if (total > MAX_TOTAL_BYTES) {
        errors.push("Attachments are too large together. Keep the total under 9 MB.");
        added.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      } else if (added.length > 0) {
        onChange(next);
      }
      if (errors.length > 0) setError(errors[0]);
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function removeItem(index: number) {
    const target = items[index];
    if (target) URL.revokeObjectURL(target.previewUrl);
    onChange(items.filter((_, i) => i !== index));
    setError("");
  }

  return (
    <div className={styles.uploader}>
      <div className={styles.uploaderHead}>
        <div>
          <strong>
            Add evidence <span>optional</span>
          </strong>
          <p>Photos or a short clip make a report stronger. Images are resized on your device before upload.</p>
        </div>
        <span className={styles.attachmentCount}>{items.length}/{MAX_FILES}</span>
      </div>

      <div className={styles.evidenceGrid}>
        {items.map((item, index) => (
          <div key={`${item.originalName}-${index}`} className={styles.evidenceCard}>
            {item.kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.previewUrl} alt={`Attached evidence: ${item.originalName}`} className={styles.evidenceThumb} />
            ) : (
              <div className={styles.videoThumb}>
                <Video size={26} aria-hidden="true" />
                <span>Video clip</span>
              </div>
            )}
            <button
              type="button"
              className={styles.removeEvidence}
              onClick={() => removeItem(index)}
              aria-label={`Remove ${item.originalName}`}
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
            <div className={styles.evidenceMeta}>
              <strong title={item.originalName}>{item.originalName}</strong>
              <div className={styles.evidenceTags}>
                <span>{formatBytes(item.sizeBytes)}</span>
                {item.kind === "image" && item.localQuality && (
                  <span
                    className={
                      item.localQuality === "good"
                        ? styles.qGood
                        : item.localQuality === "fair"
                          ? styles.qFair
                          : styles.qPoor
                    }
                  >
                    {item.localQuality === "good"
                      ? "Looks clear"
                      : item.localQuality === "fair"
                        ? "Fair quality"
                        : "Dark or blurry"}
                  </span>
                )}
                {item.kind === "video" && <span className={styles.qFair}>Short clip</span>}
              </div>
            </div>
          </div>
        ))}

        {items.length < MAX_FILES && (
          <label htmlFor={inputId} className={`${styles.dropzone}${processing ? ` ${styles.dropzoneBusy}` : ""}`}>
            <input
              ref={inputRef}
              id={inputId}
              data-testid="evidence-input"
              type="file"
              className="srOnly"
              accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(",")}
              multiple
              disabled={processing}
              onChange={(e) => handleFiles(e.target.files)}
            />
            {processing ? (
              <>
                <Loader2 size={22} className="spin" aria-hidden="true" />
                <strong>Checking your file…</strong>
                <span>This takes a moment on your device.</span>
              </>
            ) : (
              <>
                <span className={styles.dropIcon}>
                  <Upload size={19} aria-hidden="true" />
                </span>
                <strong>Add photo or video</strong>
                <span>JPG, PNG, WebP · MP4, WebM, MOV up to 5 MB</span>
              </>
            )}
          </label>
        )}
      </div>

      {error && (
        <div className={styles.inlineError} role="alert">
          {error}
        </div>
      )}
      <p className={styles.privacyNote}>
        <LockKeyhole size={13} aria-hidden="true" /> Evidence is private. Authorised officials can view it; the public
        timeline cannot.
      </p>
    </div>
  );
}

export const evidenceIcons = { Camera, ImageIcon };
