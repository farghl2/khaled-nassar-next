import { briefFieldInvalid } from "./brief-errors";

export const WHAT_HAPPENED_MAX = 200;
export const WHY_IT_MATTERS_MAX = 300;
export const MY_TAKE_MAX = 300;
export const MAX_POSITION = 5;

export type BriefItemProps = {
  /** 1 to 5, in display order. */
  position: number;
  articleId: string | null;
  whatHappened: string;
  whyItMatters: string;
  myTake: string | null;
};

export type BriefItemInput = {
  position: number;
  articleId?: string | null;
  whatHappened: string;
  whyItMatters: string;
  myTake?: string | null;
};

/** Field names follow the request: `items.{index}.{field}`, index counted from 0. */
function itemField(position: number, field: string): string {
  return `items.${position - 1}.${field}`;
}

function requiredText(position: number, field: string, value: string, max: number): string {
  const trimmed = value.trim();
  if (!trimmed) throw briefFieldInvalid(itemField(position, field), "required", "Write this part of the item");
  if (trimmed.length > max) throw briefFieldInvalid(itemField(position, field), "length", `Use at most ${max} characters`);
  return trimmed;
}

/**
 * One brief item (spec 06 §3.1): "What happened" (شنو صار؟), "Why it matters" (ليش يهمك؟) and an
 * optional "My take" (رأيي), with an optional link to an article.
 */
export class BriefItem {
  private constructor(readonly props: BriefItemProps) {}

  static create(input: BriefItemInput): BriefItem {
    if (!Number.isInteger(input.position) || input.position < 1 || input.position > MAX_POSITION) {
      throw briefFieldInvalid("items", "position", `Positions go from 1 to ${MAX_POSITION}`);
    }
    const take = input.myTake?.trim() ? requiredText(input.position, "myTake", input.myTake, MY_TAKE_MAX) : null;
    return new BriefItem({
      position: input.position,
      articleId: input.articleId ?? null,
      whatHappened: requiredText(input.position, "whatHappened", input.whatHappened, WHAT_HAPPENED_MAX),
      whyItMatters: requiredText(input.position, "whyItMatters", input.whyItMatters, WHY_IT_MATTERS_MAX),
      myTake: take,
    });
  }

  /** An item read back from storage; trusted. */
  static restore(props: BriefItemProps): BriefItem {
    return new BriefItem({ ...props });
  }
}
