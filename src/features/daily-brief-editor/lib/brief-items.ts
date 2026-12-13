import type { BriefArticleOptionDto, BriefDto, BriefItemInputDto } from "@/shared/contracts/brief.contract";

/** Limits of one item (spec 06 §3.1 BriefItem); the server checks them again. */
export const ITEM_LIMITS = { whatHappened: 200, whyItMatters: 300, myTake: 300 } as const;
export const MAX_ITEMS = 5;
/** A brief needs 3 to 5 items to be scheduled or published (BRIEF_ITEM_COUNT). */
export const MIN_ITEMS_TO_PUBLISH = 3;

/** One item as the editor holds it: text as typed, "My take" "" when empty, and a key that survives reordering. */
export type EditableItem = {
  key: string;
  articleId: string | null;
  articleTitle: string | null;
  whatHappened: string;
  whyItMatters: string;
  myTake: string;
};

let lastKey = 0;
/** A key for a new row, unique on this page. */
export const newItemKey = () => `item-${++lastKey}`;

export function emptyItem(): EditableItem {
  return { key: newItemKey(), articleId: null, articleTitle: null, whatHappened: "", whyItMatters: "", myTake: "" };
}

export function itemsFromBrief(brief: Pick<BriefDto, "items">): EditableItem[] {
  return [...brief.items]
    .sort((a, b) => a.position - b.position)
    .map((item) => ({ key: newItemKey(), articleId: item.articleId, articleTitle: item.articleTitle, whatHappened: item.whatHappened, whyItMatters: item.whyItMatters, myTake: item.myTake ?? "" }));
}

/** Both required fields written and every field within its limit: only such items are sent. */
export function isComplete(item: EditableItem): boolean {
  const what = item.whatHappened.trim();
  const why = item.whyItMatters.trim();
  return what.length > 0 && why.length > 0 && what.length <= ITEM_LIMITS.whatHappened && why.length <= ITEM_LIMITS.whyItMatters && item.myTake.trim().length <= ITEM_LIMITS.myTake;
}

/** An item with some text that isn't complete yet: it lives only in the draft kept on this device. */
export function isUnfinished(item: EditableItem): boolean {
  return !isComplete(item) && [item.whatHappened, item.whyItMatters, item.myTake].some((text) => text.trim().length > 0);
}

/**
 * What autosave sends: the complete items in display order. An item still being written stays on this
 * device (the kept draft) until both of its required fields are filled, so autosave never fails on it.
 */
export function savePayload(items: readonly EditableItem[]): BriefItemInputDto[] {
  return items.filter(isComplete).map((item) => ({
    articleId: item.articleId,
    whatHappened: item.whatHappened.trim(),
    whyItMatters: item.whyItMatters.trim(),
    myTake: item.myTake.trim() || null,
  }));
}

/** True when the complete items are exactly the saved ones (nothing to send). */
export function matchesSaved(items: readonly EditableItem[], brief: Pick<BriefDto, "items">): boolean {
  return JSON.stringify(savePayload(items)) === JSON.stringify(savePayload(itemsFromBrief(brief)));
}

/** Moves the item at `from` to `to` (drag on desktop, up and down buttons on phones). */
export function moveItem(items: readonly EditableItem[], from: number, to: number): EditableItem[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items];
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as EditableItem);
  return next;
}

/** Links an article and fills the fields still empty with its prefill (A-BRIEF-01); written text is kept. */
export function linkArticle(item: EditableItem, option: BriefArticleOptionDto): EditableItem {
  return {
    ...item,
    articleId: option.articleId,
    articleTitle: option.title,
    whatHappened: item.whatHappened.trim() ? item.whatHappened : option.prefill.whatHappened,
    whyItMatters: item.whyItMatters.trim() ? item.whyItMatters : (option.prefill.whyItMatters ?? ""),
  };
}

export const unlinkArticle = (item: EditableItem): EditableItem => ({ ...item, articleId: null, articleTitle: null });

/** How many complete items there are, and whether that is enough to publish or schedule. */
export function readiness(items: readonly EditableItem[]): { complete: number; enough: boolean } {
  const complete = items.filter(isComplete).length;
  return { complete, enough: complete >= MIN_ITEMS_TO_PUBLISH && complete <= MAX_ITEMS };
}

/** The instant of a Kuwait clock time on a Kuwait day (UTC+3 all year), as ISO. */
export function kuwaitInstant(day: string, time: string): string {
  return new Date(`${day}T${time}:00+03:00`).toISOString();
}

/** "07:00": the Kuwait clock time of an instant. */
export function kuwaitClock(iso: string): string {
  const shifted = new Date(new Date(iso).getTime() + 3 * 60 * 60 * 1000);
  return shifted.toISOString().slice(11, 16);
}

/** Today's day in Kuwait, YYYY-MM-DD. */
export function kuwaitToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
