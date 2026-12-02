import { isSlug } from "@/shared/vocabulary/slug";
import { InvalidSlugError } from "./taxonomy-errors";

/** Checks a section or tag slug (spec 04 §3.1); reservation and uniqueness are checked by use cases. */
export function parseSlug(value: string): string {
  if (!isSlug(value)) throw new InvalidSlugError();
  return value;
}
