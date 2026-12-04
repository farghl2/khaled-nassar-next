import type { Permission } from "@/shared/vocabulary/permissions";

/** Managing story files (spec 05 §5). */
export const MANAGE_FILES: Permission = "files";
/** The editor's story file picker: file managers and writers (spec 05 §5, `options`). */
export const PICK_FILES: readonly Permission[] = ["files", "draft"];
