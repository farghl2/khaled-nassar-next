import type { Permission } from "@/shared/vocabulary/permissions";

/**
 * Who may read sections and tags: anyone who manages them, writes articles or views all content (spec 04 §5),
 * and whoever edits the site menu, which links to sections (spec 08 §8.1).
 */
export const READ_TAXONOMY: readonly Permission[] = ["taxonomy", "draft", "viewContent", "siteNav"];
/** Who may create a tag: managers, and writers tagging their own articles (spec 04 §2.1). */
export const CREATE_TAG: readonly Permission[] = ["taxonomy", "draft"];
