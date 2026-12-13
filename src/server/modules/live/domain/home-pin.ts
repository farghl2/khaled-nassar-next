import { LeadStoryDurationInvalidError } from "./lead-story-errors";

export type Language = "ar" | "en";

const HOUR_MS = 60 * 60 * 1000;
/** A pin with an end lasts at least this long (spec 06 §4.2). */
export const MIN_PIN_MS = HOUR_MS;
/** …and at most this long; longer pins are "until I remove it". */
export const MAX_PIN_MS = 7 * 24 * HOUR_MS;

export type HomePinProps = {
  language: Language;
  articleId: string;
  /** null: until someone removes it. */
  pinnedUntil: Date | null;
  /** null when the person who pinned was removed. */
  pinnedBy: string | null;
  createdAt: Date;
};

/**
 * The lead story of the home page in one language (R-HOME-04, spec 06 §2.12). At most one per language.
 * Nothing switches a pin off when it ends: it is simply not in effect any more (ADR 016, read-time expiry).
 */
export class HomePin {
  constructor(readonly props: HomePinProps) {}

  /** A new pin from now. Refuses an end less than 1 hour or more than 7 days ahead. */
  static create(input: { language: Language; articleId: string; pinnedUntil: Date | null; pinnedBy: string; now: Date }): HomePin {
    if (input.pinnedUntil) {
      const length = input.pinnedUntil.getTime() - input.now.getTime();
      if (length < MIN_PIN_MS || length > MAX_PIN_MS) throw new LeadStoryDurationInvalidError();
    }
    return new HomePin({ language: input.language, articleId: input.articleId, pinnedUntil: input.pinnedUntil, pinnedBy: input.pinnedBy, createdAt: input.now });
  }

  /** In effect while it has no end, or until its end (the end itself is no longer in effect). */
  isInEffectAt(now: Date): boolean {
    return this.props.pinnedUntil === null || this.props.pinnedUntil.getTime() > now.getTime();
  }
}
