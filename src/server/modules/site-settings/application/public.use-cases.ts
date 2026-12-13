import type { ClockPort } from "@/server/platform/clock/clock.port";
import { deriveBrandTokens, type BrandTokens } from "@/shared/vocabulary/brand-colour";
import type { SettingsRepository } from "../domain/repositories";
import type { SettingsGroup, SettingsValue } from "../domain/settings-group";
import { identityGroup, type IdentityValue } from "../domain/groups/identity";
import { normaliseValue } from "../domain/settings-value";
import type { SiteFrameView } from "@/shared/contracts/site-frame.contract";
import { briefGroup } from "../domain/groups/brief";
import { homeGroup } from "../domain/groups/home";
import { integrationsGroup } from "../domain/groups/integrations";
import { menuGroup } from "../domain/groups/menu";
import { socialGroup, type SocialValue } from "../domain/groups/social";
import { copyrightFor, resolveMenu } from "../domain/site-menu";
import { SOCIAL_NETWORKS, xHandleFromUrl } from "@/shared/vocabulary/social-accounts";
import type { HomeBlockKey } from "@/shared/vocabulary/site-navigation";
import type { PublicSections, SettingsMedia } from "./ports/site-settings-ports";
import type { PublishedPageLink } from "./public-pages.use-cases";

/** The published static pages (ListPublishedPages): menu page items, footer links, policy links. */
export type PublishedPagesSource = { execute(): Promise<PublishedPageLink[]> };
export const NO_PUBLISHED_PAGES: PublishedPagesSource = { execute: async () => [] };

/** `/{lang}/{slug}` and the title in the language of every published page. */
export function pageLinks(pages: readonly PublishedPageLink[], language: Language) {
  return pages.map((page) => ({ id: page.id, kind: page.kind, title: page.title[language], href: `/${language}/${page.slug}` }));
}

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

export type SiteIdentity = IdentityValue & { brandTokens: BrandTokens };

/**
 * The identity as the public frame reads it, no actor (spec 08 §4, public reads). Reading never fails:
 * a missing row gives the default.
 */
export class GetSiteIdentity {
  constructor(private readonly settings: SettingsRepository) {}

  async execute(): Promise<SiteIdentity> {
    const identity = normaliseValue(identityGroup, (await this.settings.find(identityGroup.key))?.value);
    return { ...identity, brandTokens: deriveBrandTokens(identity.brandColour) };
  }
}

export type SiteFrame = SiteFrameView;

/**
 * The public frame for a language. The composition root calls it inside `"use cache"` with the
 * `settings:*`, `sections` and `pages` tags (§3.6), so a page view never reads settings from the database.
 * The footer links the About page, every published static page and the corrections log.
 */
export class GetSiteFrame {
  constructor(
    private readonly identity: GetSiteIdentity,
    private readonly settings: SettingsRepository,
    private readonly media: SettingsMedia,
    private readonly sections: PublicSections,
    private readonly clock: ClockPort,
    private readonly pages: PublishedPagesSource = NO_PUBLISHED_PAGES,
  ) {}

  async execute(input: { language: Language }): Promise<SiteFrame> {
    const { language } = input;
    const [identity, sections, menu, social, published, integrations] = await Promise.all([
      this.identity.execute(),
      this.sections.list(language),
      readGroup(this.settings, menuGroup),
      readGroup(this.settings, socialGroup),
      this.pages.execute(),
      readGroup(this.settings, integrationsGroup),
    ]);
    const pages = pageLinks(published, language);
    const logo = identity.logoMediaId ? ((await this.media.previews([identity.logoMediaId])).get(identity.logoMediaId) ?? null) : null;
    const menuSections = sections
      .filter((section) => section.hasArticles)
      .map((section) => ({ id: section.id, name: language === "ar" ? section.nameAr : section.nameEn, href: `/${language}/sections/${section.slug}` }));
    const secondLine = identity.headerSecondLine[language].trim();
    return {
      language,
      siteName: identity.siteName[language],
      headerName: identity.headerName[language],
      headerSecondLine: secondLine === "" ? null : secondLine,
      letterMark: identity.letterMark[language],
      logo,
      brandTokens: identity.brandTokens,
      defaultTheme: identity.defaultTheme,
      defaultLanguage: identity.defaultLanguage,
      menu: resolveMenu(menu.items, language, menuSections, pages),
      footer: {
        statement: identity.opinionStatement[language],
        copyright: copyrightFor(identity.copyrightLine[language], this.clock.now().getUTCFullYear()),
        socials: visibleSocials(social),
        links: [
          { key: "about", href: `/${language}/about`, label: null },
          ...pages.map((page) => ({ key: page.id, href: page.href, label: page.title })),
          { key: "corrections", href: `/${language}/corrections`, label: null },
        ],
      },
      measurementId: integrations.measurementId === "" ? null : integrations.measurementId,
    };
  }
}

/** The language for a visit with no language in the URL and no saved choice (§2.15). */
export class GetDefaultLanguage {
  constructor(private readonly identity: GetSiteIdentity) {}

  async execute(): Promise<Language> {
    return (await this.identity.execute()).defaultLanguage;
  }
}

/** A group as saved, or its default: reading never fails (spec 08 §3.1). */
async function readGroup<Value extends SettingsValue>(settings: SettingsRepository, group: SettingsGroup<Value>): Promise<Value> {
  return normaliseValue(group, (await settings.find(group.key))?.value);
}

/** Accounts with a link that the journalist shows, in the fixed network order. */
function visibleSocials(social: SocialValue) {
  return SOCIAL_NETWORKS.flatMap((network) => {
    const account = social.accounts[network];
    return account.visible && account.url !== "" ? [{ key: network, url: account.url }] : [];
  });
}

/**
 * The visible home blocks under the lead story, in the saved order (spec 08 §4). Called inside
 * `"use cache"` with the `settings:home` tag. The lead story always stays first (§2.1).
 */
export class GetHomeLayout {
  constructor(private readonly settings: SettingsRepository) {}

  async execute(): Promise<HomeBlockKey[]> {
    const home = await readGroup(this.settings, homeGroup);
    return home.blocks.filter((block) => block.visible).map((block) => block.key);
  }
}

export type SharingDefaults = {
  whatsappTemplate: string;
  /** The channel per language; English falls back to the Arabic one. null: no channel yet. */
  whatsappChannel: { ar: string | null; en: string | null };
  /** `@handle` for `twitter:site`, from the X account. */
  xHandle: string | null;
};

/** What spec 03's share buttons and metadata need from the `social` group (spec 08 §4). */
export class GetSharingDefaults {
  constructor(private readonly settings: SettingsRepository) {}

  async execute(): Promise<SharingDefaults> {
    const social = await readGroup(this.settings, socialGroup);
    const ar = social.whatsappChannel.ar.trim() || null;
    const en = social.whatsappChannel.en.trim() || ar;
    return { whatsappTemplate: social.whatsappTemplate, whatsappChannel: { ar, en }, xHandle: xHandleFromUrl(social.accounts.x.url) };
  }
}

/**
 * When the daily brief usually goes out, "HH:mm" in Kuwait time (spec 06 §2.11). The brief module reads
 * it through its BriefSettings port: the schedule default and the "today's brief comes out at…" line.
 */
export class GetBriefUsualTime {
  constructor(private readonly settings: SettingsRepository) {}

  async execute(): Promise<string> {
    return (await readGroup(this.settings, briefGroup)).usualTime;
  }
}
