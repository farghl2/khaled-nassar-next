import type { BriefSettings } from "../application/ports/brief-ports";

/** The usual time a brief goes out, Kuwait time (spec 06 §2.11 default). */
export const DEFAULT_USUAL_BRIEF_TIME = "07:00";

/**
 * Brief settings before the "Daily brief" settings group exists. Spec 06 slice 2 replaces this with
 * an adapter that reads the `brief` group from the site-settings registry.
 */
export class FixedBriefSettings implements BriefSettings {
  async usualTime(): Promise<string> {
    return DEFAULT_USUAL_BRIEF_TIME;
  }
}
