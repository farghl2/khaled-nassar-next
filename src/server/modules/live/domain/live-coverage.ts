import { isSlug } from "@/shared/vocabulary/slug";
import type { Language } from "./home-pin";
import { LiveEndedError, LiveInvalidError } from "./live-errors";

/** Text lengths (spec 06 §3.2); the database checks them too. */
export const LIVE_LIMITS = { title: { min: 5, max: 120 }, pinnedSummary: { min: 10, max: 600 }, text: { min: 1, max: 1500 } } as const;

export type LiveStatus = "live" | "ended";

export type LiveCoverageProps = {
  id: string;
  slug: string;
  language: Language;
  title: string;
  pinnedSummary: string;
  summaryUpdatedAt: Date;
  status: LiveStatus;
  articleId: string | null;
  startedAt: Date;
  endedAt: Date | null;
  createdBy: string;
  /** The version readers poll on: moves with every change to the coverage or its updates. */
  updatedAt: Date;
};

function checked(field: keyof typeof LIVE_LIMITS, value: string): string {
  const text = value.trim();
  const { min, max } = LIVE_LIMITS[field];
  if (text.length < min || text.length > max) throw new LiveInvalidError(field);
  return text;
}

/**
 * Live coverage of an event (A-LIVE-02, R-LIVE-02, spec 06 §3.2): public from the moment it starts, one
 * language, an English slug that never changes. `live → ended`; nothing changes after it ends.
 */
export class LiveCoverage {
  constructor(readonly props: LiveCoverageProps) {}

  get id(): string {
    return this.props.id;
  }

  get isLive(): boolean {
    return this.props.status === "live";
  }

  static start(input: { id: string; slug: string; language: Language; title: string; pinnedSummary: string; articleId: string | null; createdBy: string; now: Date }): LiveCoverage {
    if (!isSlug(input.slug)) throw new LiveInvalidError("slug");
    return new LiveCoverage({
      id: input.id,
      slug: input.slug,
      language: input.language,
      title: checked("title", input.title),
      pinnedSummary: checked("pinnedSummary", input.pinnedSummary),
      summaryUpdatedAt: input.now,
      status: "live",
      articleId: input.articleId,
      startedAt: input.now,
      endedAt: null,
      createdBy: input.createdBy,
      updatedAt: input.now,
    });
  }

  /** A new title and/or summary. A changed summary moves "Last updated" (`summaryUpdatedAt`). */
  edit(input: { title?: string; pinnedSummary?: string }, now: Date): void {
    this.assertLive();
    if (input.title !== undefined) this.props.title = checked("title", input.title);
    if (input.pinnedSummary !== undefined) {
      const summary = checked("pinnedSummary", input.pinnedSummary);
      if (summary !== this.props.pinnedSummary) this.props.summaryUpdatedAt = now;
      this.props.pinnedSummary = summary;
    }
    this.touch(now);
  }

  /** Readers' version moves: an update was posted, edited or deleted. */
  touch(now: Date): void {
    this.props.updatedAt = now;
  }

  end(now: Date): void {
    this.assertLive();
    this.props.status = "ended";
    this.props.endedAt = now;
    this.touch(now);
  }

  assertLive(): void {
    if (!this.isLive) throw new LiveEndedError();
  }
}

export type LiveUpdateProps = {
  id: string;
  coverageId: string;
  /** Made on the phone: a retry with the same id returns the first update. */
  clientId: string;
  text: string;
  imageId: string | null;
  isKey: boolean;
  postedAt: Date;
  postedBy: string;
  editedAt: Date | null;
};

/** One update of a coverage. Editing sets `editedAt` ("تحدّث" for readers). */
export class LiveUpdate {
  constructor(readonly props: LiveUpdateProps) {}

  get id(): string {
    return this.props.id;
  }

  static post(input: { id: string; coverage: LiveCoverage; clientId: string; text: string; imageId: string | null; isKey: boolean; postedBy: string; now: Date }): LiveUpdate {
    input.coverage.assertLive();
    const update = new LiveUpdate({
      id: input.id,
      coverageId: input.coverage.id,
      clientId: input.clientId,
      text: checked("text", input.text),
      imageId: input.imageId,
      isKey: input.isKey,
      postedAt: input.now,
      postedBy: input.postedBy,
      editedAt: null,
    });
    input.coverage.touch(input.now);
    return update;
  }

  edit(coverage: LiveCoverage, input: { text?: string; imageId?: string | null; isKey?: boolean }, now: Date): void {
    coverage.assertLive();
    if (input.text !== undefined) this.props.text = checked("text", input.text);
    if (input.imageId !== undefined) this.props.imageId = input.imageId;
    if (input.isKey !== undefined) this.props.isKey = input.isKey;
    this.props.editedAt = now;
    coverage.touch(now);
  }
}
