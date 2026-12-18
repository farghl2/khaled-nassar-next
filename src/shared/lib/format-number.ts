/** Numbers in the dashboard: Western digits in both languages (as the rest of the dashboard), grouped. */
export function formatCount(value: number, language: string): string {
  return new Intl.NumberFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { maximumFractionDigits: 0 }).format(value);
}

/** 0.183 → "18%"; small values keep one decimal. */
export function formatPercent(value: number, language: string): string {
  return new Intl.NumberFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { style: "percent", maximumFractionDigits: Math.abs(value) < 0.1 ? 1 : 0 }).format(value);
}

/** Seconds as "2:05" (minutes:seconds). */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
