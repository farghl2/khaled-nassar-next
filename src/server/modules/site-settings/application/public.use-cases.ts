import { deriveBrandTokens, type BrandTokens } from "@/shared/vocabulary/brand-colour";
import type { SettingsRepository } from "../domain/repositories";
import { identityGroup, type IdentityValue } from "../domain/groups/identity";
import { normaliseValue } from "../domain/settings-value";

export type SiteIdentity = IdentityValue & { brandTokens: BrandTokens };

/**
 * The identity as the public frame reads it, no actor (spec 08 §4, public reads). Slice 2 calls it inside
 * `"use cache"` with the `settings:identity` tag; reading never fails, a missing row gives the default.
 */
export class GetSiteIdentity {
  constructor(private readonly settings: SettingsRepository) {}

  async execute(): Promise<SiteIdentity> {
    const identity = normaliseValue(identityGroup, (await this.settings.find(identityGroup.key))?.value);
    return { ...identity, brandTokens: deriveBrandTokens(identity.brandColour) };
  }
}
