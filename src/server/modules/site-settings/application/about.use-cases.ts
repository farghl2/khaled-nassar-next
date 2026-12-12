import { buildAboutPageView, type AboutPageView } from "@/shared/contracts/about-page.contract";
import { SOCIAL_NETWORKS } from "@/shared/vocabulary/social-accounts";
import { aboutGroup, type AboutValue } from "../domain/groups/about";
import { identityGroup } from "../domain/groups/identity";
import { socialGroup } from "../domain/groups/social";
import type { SettingsRepository } from "../domain/repositories";
import type { SettingsGroup, SettingsValue } from "../domain/settings-group";
import { normaliseValue } from "../domain/settings-value";
import type { JournalistFacts, JournalistProfile, SettingsMedia } from "./ports/site-settings-ports";

type Language = "ar" | "en";

async function readGroup<Value extends SettingsValue>(settings: SettingsRepository, group: SettingsGroup<Value>): Promise<Value> {
  return normaliseValue(group, (await settings.find(group.key))?.value);
}

async function photoOf(media: SettingsMedia, about: AboutValue) {
  if (!about.photoMediaId) return null;
  return (await media.previews([about.photoMediaId])).get(about.photoMediaId) ?? null;
}

/**
 * Everything the public About page shows in one language (spec 08 §4). Called inside `"use cache"`
 * with the `settings:about`, `settings:social` and `settings:identity` tags. Reading never fails.
 */
export class GetAboutPage {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly media: SettingsMedia,
  ) {}

  async execute(input: { language: Language }): Promise<AboutPageView> {
    const { language } = input;
    const [about, social, identity] = await Promise.all([readGroup(this.settings, aboutGroup), readGroup(this.settings, socialGroup), readGroup(this.settings, identityGroup)]);
    const photo = await photoOf(this.media, about);
    const accounts = SOCIAL_NETWORKS.map((network) => ({ key: network, ...social.accounts[network] })).filter((account) => account.url !== "");
    return buildAboutPageView({ about, language, photo, accounts, opinionStatement: identity.opinionStatement[language] });
  }
}

/**
 * The journalist for structured data and llms.txt (spec 08 §4, GetPublisherProfile): the About settings.
 * The composition root passes it where the SEO use cases ask for a JournalistProfile.
 */
export class GetJournalistFacts implements JournalistProfile {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly media: SettingsMedia,
  ) {}

  async facts(): Promise<JournalistFacts> {
    const about = await readGroup(this.settings, aboutGroup);
    const photo = await photoOf(this.media, about);
    return { name: about.name, jobTitle: about.title, shortBio: about.shortBio, specialities: about.specialities, photoUrl: photo?.url ?? null };
  }
}
