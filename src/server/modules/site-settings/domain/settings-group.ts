import type { Permission } from "@/shared/vocabulary/permissions";

/** One settings group's stored value: a flat object of top-level fields (spec 08 §3.1). */
export type SettingsValue = Record<string, unknown>;

export type Bilingual = { ar: string; en: string };

/** Settings keys known to the app. Spec 08 slices add the others (about, menu, home, seo, social, ai_crawlers, integrations). */
export type SettingsKey = "identity";

/** A media field of a group: checked on save and recorded as a usage of the image (spec 08 §4). */
export type MediaField = { field: string; role: "logo" | "photo" | "share_image" | "publisher_logo" };

export type RuleContext<Value> = {
  /** The value before this save (normalised). */
  before: Value;
  /** The typed confirmation some changes need (hide from search, spec 08 §3.1). */
  confirmation?: string;
  now: Date;
};

/**
 * Everything the app knows about one group: who may edit it, its default, its rules, the cache tags
 * its pages read, and how to label its fields in the history. Adding a group is one of these plus its contract.
 */
export interface SettingsGroup<Value extends SettingsValue = SettingsValue> {
  readonly key: SettingsKey;
  readonly permission: Permission;
  /** Cache tags refreshed when the group changes (spec 08 §3.6). */
  readonly tags: readonly string[];
  /** The value used until the first save; it passes the group's own rules. */
  readonly defaults: Value;
  /**
   * media_usage.owner_id is a uuid, so each group has a fixed one standing for "this settings group".
   */
  readonly mediaOwnerId: string;
  readonly mediaFields: readonly MediaField[];
  /** Business rules on top of the shape check; throws a domain error. */
  check(value: Value, context: RuleContext<Value>): void;
  /** Puts a valid value in its stored order (e.g. experience newest first). */
  tidy?(value: Value): Value;
  /** One-line summary for the settings hub. */
  summary(value: Value): Record<string, unknown>;
  /** The words for each top-level field, for history labels. */
  readonly fieldLabels: Readonly<Record<string, Bilingual>>;
}
