import type { Actor } from "@/server/platform/permissions/actor";
import type { GoogleConnectionState } from "@/shared/vocabulary/google-connection";
import { seoGroup } from "../domain/groups/seo";
import type { SettingsRepository } from "../domain/repositories";
import { normaliseValue } from "../domain/settings-value";
import type { SiteDeployment } from "./ports/site-settings-ports";

export type SiteStatus = {
  hiddenFromSearch: boolean;
  /** `setting`: hidden in SEO settings; `not_production`: a preview or staging copy. */
  reason: "setting" | "not_production" | null;
  googleConnection: GoogleConnectionState;
};

/** For the dashboard banner (spec 08 §8.1, site-status-banner). Any signed-in staff member. */
export class GetSiteStatus {
  constructor(
    private readonly deployment: SiteDeployment,
    private readonly settings: SettingsRepository,
    private readonly google: { execute(): Promise<GoogleConnectionState> } = { execute: async () => "not_connected" },
  ) {}

  async execute(_actor: Actor): Promise<SiteStatus> {
    const seo = normaliseValue(seoGroup, (await this.settings.find(seoGroup.key))?.value);
    // The setting is named first: turning it off is something the journalist can do.
    const reason = seo.hideFromSearch ? "setting" : this.deployment.indexable ? null : "not_production";
    return { hiddenFromSearch: reason !== null, reason, googleConnection: await this.google.execute() };
  }
}
