import type { SiteFrameView } from "@/shared/contracts/site-frame.contract";
import type { IdentitySettings } from "@/shared/contracts/site-settings.contract";
import { deriveBrandTokens } from "@/shared/vocabulary/brand-colour";

/**
 * Messages between a settings form and its preview iframe (spec 08 §2.20). The iframe renders the real
 * public frame at the real width; the form sends the unsaved draft. Both sides check the origin.
 */
export const PREVIEW_KINDS = ["identity"] as const;
export type PreviewKind = (typeof PREVIEW_KINDS)[number];

export const isPreviewKind = (value: string): value is PreviewKind => (PREVIEW_KINDS as readonly string[]).includes(value);

export type PreviewDraft = {
  kind: "identity";
  language: "ar" | "en";
  theme: "light" | "dark";
  value: IdentitySettings;
  logoUrl: string | null;
};

export type PreviewMessage = { type: "kn-preview:draft"; draft: PreviewDraft } | { type: "kn-preview:ready" };

/** Only messages from this same site, with a known shape, are used. */
export function previewMessageOf(event: MessageEvent, ownOrigin: string): PreviewMessage | null {
  if (event.origin !== ownOrigin) return null;
  const data: unknown = event.data;
  if (typeof data !== "object" || data === null || !("type" in data)) return null;
  if (data.type === "kn-preview:ready") return { type: "kn-preview:ready" };
  if (data.type === "kn-preview:draft" && "draft" in data && typeof data.draft === "object" && data.draft !== null) return data as PreviewMessage;
  return null;
}

/** "© {year} …" with this year. */
export function withYear(line: string, now: Date = new Date()): string {
  return line.replaceAll("{year}", String(now.getFullYear()));
}

/** The public frame for an unsaved draft: what the preview iframe draws (spec 08 §2.20). */
export function previewFrameView(draft: PreviewDraft, now: Date = new Date()): SiteFrameView {
  const { value, language } = draft;
  const base = `/${language}`;
  return {
    language,
    siteName: value.siteName[language],
    headerName: value.headerName[language],
    headerSecondLine: value.headerSecondLine[language] || null,
    letterMark: value.letterMark[language],
    logo: draft.logoUrl ? { url: draft.logoUrl, width: 40, height: 40 } : null,
    brandTokens: deriveBrandTokens(value.brandColour),
    defaultTheme: value.defaultTheme,
    defaultLanguage: value.defaultLanguage,
    menu: [
      { kind: "link", key: "home", href: base, label: null },
      { kind: "link", key: "files", href: `${base}/files`, label: null },
      { kind: "link", key: "opinion", href: `${base}/opinion`, label: null },
      { kind: "link", key: "about", href: `${base}/about`, label: null },
    ],
    footer: { statement: value.opinionStatement[language], copyright: withYear(value.copyrightLine[language], now), socials: [], links: [] },
  };
}
