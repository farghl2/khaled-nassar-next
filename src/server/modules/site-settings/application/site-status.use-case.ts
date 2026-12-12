import type { Actor } from "@/server/platform/permissions/actor";
import type { SiteDeployment } from "./ports/site-settings-ports";

export type SiteStatus = {
  hiddenFromSearch: boolean;
  /** `setting`: hidden in SEO settings (slice 5); `not_production`: a preview or staging copy. */
  reason: "setting" | "not_production" | null;
  googleConnection: "not_connected" | "connected" | "failing";
};

/** For the dashboard banner (spec 08 §8.1, site-status-banner). Any signed-in staff member. */
export class GetSiteStatus {
  constructor(private readonly deployment: SiteDeployment) {}

  async execute(_actor: Actor): Promise<SiteStatus> {
    const hidden = !this.deployment.indexable;
    return { hiddenFromSearch: hidden, reason: hidden ? "not_production" : null, googleConnection: "not_connected" };
  }
}
