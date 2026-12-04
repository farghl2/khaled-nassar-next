import { fieldInvalid, TimelineEventIsLinkedError } from "./story-file-errors";
import { addDays, cleanHttpsUrl, cleanText, isDay, kuwaitDay, LANGUAGES } from "./text";

export const EVENT_TEXT_MAX = 200;
export const EVENT_SOURCE_MAX = 120;

export interface TimelineEventProps {
  id: string;
  storyFileId: string;
  /** Set for a linked event (§2.2): its line and date come from the article. */
  articleId: string | null;
  /** YYYY-MM-DD, Kuwait day. Null for linked events. */
  eventDate: string | null;
  textAr: string | null;
  textEn: string | null;
  sourceAr: string | null;
  sourceEn: string | null;
  sourceUrl: string | null;
  isKey: boolean;
  isHidden: boolean;
  /** Order within one date (§2.5). */
  position: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ManualEventFields {
  eventDate?: string;
  textAr?: string | null;
  textEn?: string | null;
  sourceAr?: string | null;
  sourceEn?: string | null;
  sourceUrl?: string | null;
  isKey?: boolean;
  isHidden?: boolean;
}

/** What a linked event lets the journalist change (§3.3). */
export interface LinkedEventFields {
  textAr?: string | null;
  textEn?: string | null;
  isKey?: boolean;
  isHidden?: boolean;
}

type ManualText = Pick<TimelineEventProps, "eventDate" | "textAr" | "textEn" | "sourceAr" | "sourceEn" | "sourceUrl">;

function checkManual(fields: { eventDate?: string | null } & Partial<Omit<ManualText, "eventDate">>, now: Date): ManualText {
  if (!fields.eventDate || !isDay(fields.eventDate)) throw fieldInvalid("eventDate", "required", "Choose the day it happened");
  // A typo guard: no more than one day in the future, Kuwait time.
  if (fields.eventDate > addDays(kuwaitDay(now), 1)) throw fieldInvalid("eventDate", "future", "The date can't be more than one day ahead");
  const checked: ManualText = {
    eventDate: fields.eventDate,
    textAr: cleanText("textAr", fields.textAr, EVENT_TEXT_MAX),
    textEn: cleanText("textEn", fields.textEn, EVENT_TEXT_MAX),
    sourceAr: cleanText("sourceAr", fields.sourceAr, EVENT_SOURCE_MAX),
    sourceEn: cleanText("sourceEn", fields.sourceEn, EVENT_SOURCE_MAX),
    sourceUrl: cleanHttpsUrl("sourceUrl", fields.sourceUrl),
  };
  if (!checked.textAr && !checked.textEn) throw fieldInvalid("textAr", "required", "Write what happened in at least one language");
  for (const language of LANGUAGES) {
    const suffix = language === "ar" ? "Ar" : "En";
    if (checked[`text${suffix}`] && !checked[`source${suffix}`] && !checked.sourceUrl) {
      throw fieldInvalid(`source${suffix}`, "required", "Add the source's name in this language, or a link");
    }
  }
  return checked;
}

/**
 * One entry on a story file's timeline (spec 05 §3.3). A manual event has its own date, line and source;
 * a linked event shows its article's headline and first-publish day, and goes when the link goes.
 */
export class TimelineEvent {
  constructor(public props: TimelineEventProps) {}

  static createManual(input: ManualEventFields & { id: string; storyFileId: string; position: number; createdBy: string; now: Date }): TimelineEvent {
    const text = checkManual(input, input.now);
    return new TimelineEvent({
      id: input.id,
      storyFileId: input.storyFileId,
      articleId: null,
      ...text,
      isKey: input.isKey ?? false,
      isHidden: input.isHidden ?? false,
      position: input.position,
      createdBy: input.createdBy,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  static createLinked(input: { id: string; storyFileId: string; articleId: string; position: number; createdBy: string; now: Date }): TimelineEvent {
    return new TimelineEvent({
      id: input.id,
      storyFileId: input.storyFileId,
      articleId: input.articleId,
      eventDate: null,
      textAr: null,
      textEn: null,
      sourceAr: null,
      sourceEn: null,
      sourceUrl: null,
      isKey: false,
      isHidden: false,
      position: input.position,
      createdBy: input.createdBy,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get isLinked(): boolean {
    return this.props.articleId !== null;
  }

  /** Edits a manual event. Returns whether its date changed (the use case moves it to the end of the new day). */
  updateManual(changes: ManualEventFields, now: Date): { dateChanged: boolean } {
    if (this.isLinked) throw fieldInvalid("eventDate", "linked", "A linked event takes its date and source from the article");
    const pick = <K extends keyof ManualText>(key: K) => (changes[key] !== undefined ? changes[key] : this.props[key]);
    const text = checkManual(
      {
        eventDate: pick("eventDate"),
        textAr: pick("textAr"),
        textEn: pick("textEn"),
        sourceAr: pick("sourceAr"),
        sourceEn: pick("sourceEn"),
        sourceUrl: pick("sourceUrl"),
      },
      now,
    );
    const dateChanged = text.eventDate !== this.props.eventDate;
    this.props = {
      ...this.props,
      ...text,
      isKey: changes.isKey ?? this.props.isKey,
      isHidden: changes.isHidden ?? this.props.isHidden,
      updatedAt: now,
    };
    return { dateChanged };
  }

  /** Edits a linked event: custom lines (null = use the headline), key and hidden only. */
  updateLinked(changes: LinkedEventFields, now: Date): void {
    if (!this.isLinked) throw fieldInvalid("articleId", "manual", "This is not a linked event");
    this.props = {
      ...this.props,
      textAr: changes.textAr !== undefined ? cleanText("textAr", changes.textAr, EVENT_TEXT_MAX) : this.props.textAr,
      textEn: changes.textEn !== undefined ? cleanText("textEn", changes.textEn, EVENT_TEXT_MAX) : this.props.textEn,
      isKey: changes.isKey ?? this.props.isKey,
      isHidden: changes.isHidden ?? this.props.isHidden,
      updatedAt: now,
    };
  }

  setHidden(isHidden: boolean, now: Date): void {
    this.props = { ...this.props, isHidden, updatedAt: now };
  }

  setKey(isKey: boolean, now: Date): void {
    this.props = { ...this.props, isKey, updatedAt: now };
  }

  moveTo(position: number, now: Date): void {
    this.props = { ...this.props, position, updatedAt: now };
  }

  /** A linked event goes only with its link; hide it instead (§3.3). */
  assertDeletable(): void {
    if (this.isLinked) throw new TimelineEventIsLinkedError();
  }
}
