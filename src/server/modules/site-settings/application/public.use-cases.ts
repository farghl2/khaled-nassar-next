import type { ClockPort } from "@/server/platform/clock/clock.port";
import { deriveBrandTokens, type BrandTokens } from "@/shared/vocabulary/brand-colour";
import type { SettingsRepository } from "../domain/repositories";
import { identityGroup, type IdentityValue } from "../domain/groups/identity";
import { normaliseValue } from "../domain/settings-value";
import type { SiteFrameView } from "@/shared/contracts/site-frame.contract";
import { copyrightFor, DEFAULT_MENU, resolveMenu } from "../domain/site-menu";
import type { PublicSections, SettingsMedia } from "./ports/site-settings-ports";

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
 * The menu is the default one until the `menu` group (slice 4); socials and page links come with their groups.
 */
export class GetSiteFrame {
  constructor(
    private readonly identity: GetSiteIdentity,
    private readonly media: SettingsMedia,
    private readonly sections: PublicSections,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { language: Language }): Promise<SiteFrame> {
    const { language } = input;
    const [identity, sections] = await Promise.all([this.identity.execute(), this.sections.list(language)]);
    const logo = identity.logoMediaId ? ((await this.media.previews([identity.logoMediaId])).get(identity.logoMediaId) ?? null) : null;
    const menuSections = sections
      .filter((section) => section.hasArticles)
      .map((section) => ({ name: language === "ar" ? section.nameAr : section.nameEn, href: `/${language}/sections/${section.slug}` }));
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
      menu: resolveMenu(DEFAULT_MENU, language, menuSections),
      footer: {
        statement: identity.opinionStatement[language],
        copyright: copyrightFor(identity.copyrightLine[language], this.clock.now().getUTCFullYear()),
        socials: [],
        links: [{ key: "about", href: `/${language}/about`, label: null }],
      },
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
