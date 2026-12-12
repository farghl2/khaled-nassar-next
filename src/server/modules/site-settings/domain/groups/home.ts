import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { HOME_BLOCKS, type HomeBlockKey } from "@/shared/vocabulary/site-navigation";
import type { SettingsGroup } from "../settings-group";
import { InvalidHomeLayoutError } from "../site-settings-errors";

export type HomeBlock = { key: HomeBlockKey; visible: boolean };

/** The order and visibility of the home page blocks under the lead story (A-SITE-04, §2.1). */
export type HomeValue = { blocks: HomeBlock[] };

const isBlockKey = (key: unknown): key is HomeBlockKey => (HOME_BLOCKS as readonly unknown[]).includes(key);

export const homeGroup: SettingsGroup<HomeValue> = {
  key: "home",
  permission: "siteNav",
  tags: [CACHE_TAGS.settings("home")],
  defaults: { blocks: HOME_BLOCKS.map((key) => ({ key, visible: true })) },
  mediaOwnerId: "00000000-0000-4000-8000-5e7700000003",
  mediaFields: [],
  check(value) {
    const keys = value.blocks.map((block) => block.key);
    if (keys.length !== HOME_BLOCKS.length || new Set(keys).size !== keys.length || !HOME_BLOCKS.every((key) => keys.includes(key))) {
      throw new InvalidHomeLayoutError();
    }
  },
  /** Blocks dropped from the code are removed, repeats too; new ones are added at the end, hidden. */
  normalise(value) {
    const seen = new Set<HomeBlockKey>();
    const kept: HomeBlock[] = [];
    for (const block of Array.isArray(value.blocks) ? value.blocks : []) {
      if (!isBlockKey(block?.key) || seen.has(block.key)) continue;
      seen.add(block.key);
      kept.push({ key: block.key, visible: block.visible === true });
    }
    return { blocks: [...kept, ...HOME_BLOCKS.filter((key) => !seen.has(key)).map((key) => ({ key, visible: false }))] };
  },
  summary: (value) => ({ blocksShown: value.blocks.filter((block) => block.visible).length, blocksTotal: value.blocks.length }),
  fieldLabels: {
    blocks: { ar: "أقسام الرئيسية", en: "Home page blocks" },
  },
};
