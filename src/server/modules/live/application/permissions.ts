import type { Permission } from "@/shared/vocabulary/permissions";

/** Pinning the home page's lead story sits with the home page order (spec 06 §2.12, §5). */
export const MANAGE_LEAD_STORY: Permission = "siteNav";

/** Showing, changing and hiding the breaking banner (spec 06 §5 "Breaking"). */
export const MANAGE_BREAKING: Permission = "breaking";

/**
 * Reading which banner is on: banner staff, and whoever publishes, since publishing breaking news replaces the
 * banner and the publish screens say so first (spec 06 §2.5). The banner itself is public anyway.
 */
export const READ_CURRENT_BREAKING: readonly Permission[] = ["breaking", "publish"];

/** Starting and running live coverage (spec 06 §5 "Live"). Pointing or hiding the banner also needs `breaking`. */
export const MANAGE_LIVE: Permission = "live";
