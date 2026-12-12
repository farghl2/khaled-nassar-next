/**
 * The brand colour rules (spec 08 §3.4, §2.5). Shared by the identity form, which shows the verdict
 * live, and the server, which refuses a colour that fails. Pure functions, no imports.
 */

/** Theme colours the checks are measured against. A test reads them from src/app/styles/index.css. */
export const THEME_COLOURS = {
  lightBackground: "#f5f7f6",
  lightCard: "#ffffff",
  darkBackground: "#0e161b",
  darkCard: "#152129",
  /** Breaking news red: a brand colour close to it makes breaking news stand out less. */
  breakingRed: "#c8102e",
} as const;

export const MIN_CONTRAST = 4.5;
/** Under this, a colour passes but gets a warning. */
const COMFORTABLE_CONTRAST = 5;

export const DEFAULT_BRAND_COLOUR = "#0e6b5c";

/** The six colours offered as chips (from the prototype). */
export const BRAND_COLOUR_PRESETS = ["#0e6b5c", "#1f4e8c", "#7a2e5c", "#9a4a12", "#2e2e2e", "#00796b"] as const;

/** The default teal keeps today's hand-tuned tokens, so the site looks the same until a colour is changed. */
const DEFAULT_TOKENS: BrandTokens = {
  light: { primary: "#0e6b5c", primaryForeground: "#ffffff", ring: "#0e6b5c", primarySoft: "#e2f0ec" },
  dark: { primary: "#4fbfa8", primaryForeground: "#08211c", ring: "#4fbfa8", primarySoft: "#12302a" },
};

const HEX = /^#[0-9a-f]{6}$/i;

export function isHexColour(value: string): boolean {
  return HEX.test(value);
}

export type Rgb = { r: number; g: number; b: number };

export function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const part = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

const toLinear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG 2 contrast ratio between two colours, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

export type BrandColourVerdict = {
  verdict: "ok" | "warning" | "blocked";
  /** White text on the colour (buttons). */
  onColour: number;
  /** The colour as text on the page background (links, labels). */
  onBackground: number;
  /** Why a passing colour still gets a warning. */
  reason?: "low_margin" | "close_to_breaking_red";
};

/** Blocked under 4.5:1 in either check; a warning under 5:1 or close to the breaking red. */
export function brandColourVerdict(colour: string): BrandColourVerdict {
  const onColour = round(contrast("#ffffff", colour));
  const onBackground = round(contrast(colour, THEME_COLOURS.lightBackground));
  const ratios = { onColour, onBackground };
  const lower = Math.min(onColour, onBackground);
  if (lower < MIN_CONTRAST) return { verdict: "blocked", ...ratios };
  if (lower < COMFORTABLE_CONTRAST) return { verdict: "warning", ...ratios, reason: "low_margin" };
  if (closeToBreakingRed(colour)) return { verdict: "warning", ...ratios, reason: "close_to_breaking_red" };
  return { verdict: "ok", ...ratios };
}

const round = (ratio: number) => Math.round(ratio * 100) / 100;

function hueAndSaturation(hex: string): { hue: number; saturation: number } {
  const { r, g, b } = hexToRgb(hex);
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const lightness = (max + min) / 2;
  if (delta === 0) return { hue: 0, saturation: 0 };
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue = max === rn ? ((gn - bn) / delta) % 6 : max === gn ? (bn - rn) / delta + 2 : (rn - gn) / delta + 4;
  hue *= 60;
  return { hue: hue < 0 ? hue + 360 : hue, saturation };
}

function closeToBreakingRed(colour: string): boolean {
  const red = hueAndSaturation(THEME_COLOURS.breakingRed);
  const own = hueAndSaturation(colour);
  const hueDistance = Math.min(Math.abs(own.hue - red.hue), 360 - Math.abs(own.hue - red.hue));
  return hueDistance <= 25 && Math.abs(own.saturation - red.saturation) <= 0.35;
}

export type ThemeTokens = { primary: string; primaryForeground: string; ring: string; primarySoft: string };
export type BrandTokens = { light: ThemeTokens; dark: ThemeTokens };

/** The CSS tokens for both themes, each meeting 4.5:1 where it is used (spec 08 §3.4). */
export function deriveBrandTokens(colour: string): BrandTokens {
  const c = colour.toLowerCase();
  if (c === DEFAULT_BRAND_COLOUR) return DEFAULT_TOKENS;
  const darkPrimary = lightenUntil(c, (candidate) => Math.min(contrast(candidate, THEME_COLOURS.darkBackground), contrast(candidate, THEME_COLOURS.darkCard)) >= MIN_CONTRAST);
  return {
    light: { primary: c, primaryForeground: "#ffffff", ring: c, primarySoft: lightSoft(c) },
    dark: { primary: darkPrimary, primaryForeground: darkForeground(darkPrimary), ring: darkPrimary, primarySoft: mix(c, THEME_COLOURS.darkBackground, 0.2) },
  };
}

/** `amount` of `colour` mixed into `base` (0 to 1). */
function mix(colour: string, base: string, amount: number): string {
  const a = hexToRgb(colour);
  const b = hexToRgb(base);
  return rgbToHex({ r: b.r + (a.r - b.r) * amount, g: b.g + (a.g - b.g) * amount, b: b.b + (a.b - b.b) * amount });
}

/** A pale tint of the colour on which the colour itself still reads at 4.5:1. */
function lightSoft(colour: string): string {
  for (let amount = 0.12; amount > 0; amount -= 0.01) {
    const soft = mix(colour, "#ffffff", amount);
    if (contrast(colour, soft) >= MIN_CONTRAST) return soft;
  }
  return "#ffffff";
}

// OKLCH, so lightening keeps the hue the eye sees (Björn Ottosson's OKLab).
type Oklch = { l: number; c: number; h: number };

function toOklch(hex: string): Oklch {
  const { r, g, b } = hexToRgb(hex);
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: L, c: Math.hypot(A, B), h: Math.atan2(B, A) };
}

/** Linear sRGB of an OKLCH colour, or null when it is outside the sRGB gamut. */
function fromOklch({ l: L, c, h }: Oklch): Rgb | null {
  const A = c * Math.cos(h);
  const B = c * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  if (linear.some((v) => v < -0.0001 || v > 1.0001)) return null;
  const [r, g, b] = linear.map((v) => fromLinear(Math.min(1, Math.max(0, v)))) as [number, number, number];
  return { r, g, b };
}

/** The colour at lightness `l`, with as much of its chroma as fits in sRGB. */
function atLightness(base: Oklch, l: number): string {
  let low = 0;
  let high = base.c;
  let best = fromOklch({ l, c: 0, h: base.h }) ?? { r: 255 * l, g: 255 * l, b: 255 * l };
  for (let step = 0; step < 20; step += 1) {
    const mid = (low + high) / 2;
    const rgb = fromOklch({ l, c: mid, h: base.h });
    if (rgb) {
      best = rgb;
      low = mid;
    } else high = mid;
  }
  const full = fromOklch({ l, c: base.c, h: base.h });
  return rgbToHex(full ?? best);
}

/** Raises OKLCH lightness, same hue, until `passes`; white at worst. */
function lightenUntil(colour: string, passes: (candidate: string) => boolean): string {
  const base = toOklch(colour);
  for (let l = base.l; l <= 1; l += 0.01) {
    const candidate = atLightness(base, Math.min(1, l));
    if (passes(candidate)) return candidate;
  }
  return "#ffffff";
}

/** Text on the dark-theme primary: the same hue, very dark, at 4.5:1 or more. */
function darkForeground(darkPrimary: string): string {
  const base = toOklch(darkPrimary);
  for (let l = 0.25; l >= 0; l -= 0.01) {
    const candidate = atLightness({ ...base, c: Math.min(base.c, 0.05) }, Math.max(0, l));
    if (contrast(candidate, darkPrimary) >= MIN_CONTRAST) return candidate;
  }
  return "#000000";
}
