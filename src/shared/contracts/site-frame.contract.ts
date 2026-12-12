import type { BrandTokens } from "@/shared/vocabulary/brand-colour";

/** What the public frame (header, drawer, footer) reads for one language (spec 08 §4, GetSiteFrame). */

export type FrameSection = { name: string; href: string };

/** A menu entry. `label` is null for the built-in items: the frame names them in the page's language. */
export type FrameMenuItem =
  | { kind: "link"; key: string; href: string; label: string | null }
  | { kind: "sections"; key: "sections"; label: string | null; sections: FrameSection[] };

export type FrameFooterLink = { key: string; href: string; label: string | null };
export type FrameSocial = { key: string; url: string };

export type SiteFrameView = {
  language: "ar" | "en";
  siteName: string;
  headerName: string;
  /** null: no second line. */
  headerSecondLine: string | null;
  letterMark: string;
  logo: { url: string; width: number; height: number } | null;
  brandTokens: BrandTokens;
  defaultTheme: "light" | "dark" | "system";
  defaultLanguage: "ar" | "en";
  menu: FrameMenuItem[];
  footer: { statement: string; copyright: string; socials: FrameSocial[]; links: FrameFooterLink[] };
  /** GA4 Measurement ID for the site tag (T-GA-01); null: no tag. */
  measurementId: string | null;
};
