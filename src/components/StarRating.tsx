"use client";

import { Star } from "lucide-react";
import styles from "./report.module.css";

export function StarRating({
  value,
  onChange,
  size = 22,
  label,
}: {
  value: number;
  onChange?: (value: number) => void;
  size?: number;
  label?: string;
}) {
  if (!onChange) {
    return (
      <span className={styles.starsStatic} role="img" aria-label={`${value} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            size={size}
            strokeWidth={1.8}
            className={n <= value ? styles.starOn : styles.starOff}
            fill={n <= value ? "currentColor" : "none"}
            aria-hidden="true"
          />
        ))}
      </span>
    );
  }

  return (
    <span className={styles.starsInteractive} role="group" aria-label={label ?? "Star rating"}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`${styles.starBtn}${n <= value ? ` ${styles.starOn}` : ""}`}
          onClick={() => onChange(n)}
          aria-label={`${n} out of 5`}
          aria-pressed={value === n}
        >
          <Star
            size={size}
            strokeWidth={1.8}
            fill={n <= value ? "currentColor" : "none"}
            aria-hidden="true"
          />
        </button>
      ))}
    </span>
  );
}
