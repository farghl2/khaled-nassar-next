import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StoryFileRepository, TimelineEventRepository } from "../domain/repositories";
import type { StoryFile } from "../domain/story-file";
import { fieldInvalid, TimelineEventNotFoundError } from "../domain/story-file-errors";
import { dashboardDay, moveWithinDay, nextPositionOnDay } from "../domain/timeline";
import { type LinkedEventFields, type ManualEventFields, TimelineEvent } from "../domain/timeline-event";
import type { AfterFileChange } from "./after-file-change";
import { MANAGE_FILES } from "./permissions";
import type { StoryFileReader } from "./story-file-reader";
import { loadFile } from "./story-file-support";
import { type TimelineEntryAdmin, toTimelineAdmin } from "./story-file-views";

/** Shared steps of the timeline use cases (spec 05 §4 "Timeline"). */
class TimelineSteps {
  constructor(
    readonly files: StoryFileRepository,
    readonly events: TimelineEventRepository,
    readonly reader: StoryFileReader,
    readonly after: AfterFileChange,
    readonly audit: AuditLog,
    readonly tx: TransactionRunner,
    readonly clock: ClockPort,
  ) {}

  async eventOf(fileId: string, eventId: string): Promise<TimelineEvent> {
    const event = await this.events.findById(eventId);
    if (!event || event.props.storyFileId !== fileId) throw new TimelineEventNotFoundError();
    return event;
  }

  /** Dashboard rows (with their days) of a file, for positions and moves. */
  async rows(file: StoryFile) {
    const snapshot = await this.reader.snapshot(file);
    return snapshot.events.map((event) => ({ event, id: event.props.id, day: dashboardDay(event, snapshot.facts), position: event.props.position, createdAt: event.props.createdAt }));
  }

  async timeline(file: StoryFile): Promise<TimelineEntryAdmin[]> {
    return toTimelineAdmin(await this.reader.snapshot(file));
  }

  async entry(file: StoryFile, eventId: string): Promise<TimelineEntryAdmin> {
    return (await this.timeline(file)).find((entry) => entry.id === eventId)!;
  }

  async refresh(file: StoryFile): Promise<void> {
    if (file.props.status !== "draft") await this.after.run(file);
  }
}

export type TimelineDeps = ConstructorParameters<typeof TimelineSteps>;

/** Adds a manual event at the end of its day (A-FILE-02). */
export class AddTimelineEvent {
  private readonly steps: TimelineSteps;

  constructor(
    private readonly ids: IdGenerator,
    ...deps: TimelineDeps
  ) {
    this.steps = new TimelineSteps(...deps);
  }

  async execute(actor: Actor, fileId: string, input: ManualEventFields): Promise<TimelineEntryAdmin> {
    requirePermission(actor, MANAGE_FILES);
    const { file, event } = await this.steps.tx.run(async () => {
      const loaded = await loadFile(this.steps.files, fileId);
      const rows = await this.steps.rows(loaded);
      const created = TimelineEvent.createManual({
        ...input,
        id: this.ids.newId(),
        storyFileId: fileId,
        position: nextPositionOnDay(rows, input.eventDate ?? null),
        createdBy: actor.id,
        now: this.steps.clock.now(),
      });
      await this.steps.events.save(created);
      await this.steps.audit.record({ actorId: actor.id, action: "timeline_event_added", entityType: "story_file", entityId: fileId, details: { eventId: created.props.id } });
      return { file: loaded, event: created };
    });
    await this.steps.refresh(file);
    return this.steps.entry(file, event.props.id);
  }
}

/**
 * Edits an event (spec 05 §4). Manual: every field; a new date moves it to the end of its new day.
 * Linked: custom lines, key and hidden only. Key and hidden are also the dashboard's quick toggles.
 */
export class UpdateTimelineEvent {
  private readonly steps: TimelineSteps;

  constructor(...deps: TimelineDeps) {
    this.steps = new TimelineSteps(...deps);
  }

  async execute(actor: Actor, fileId: string, eventId: string, changes: ManualEventFields & LinkedEventFields): Promise<TimelineEntryAdmin> {
    requirePermission(actor, MANAGE_FILES);
    const file = await this.steps.tx.run(async () => {
      const loaded = await loadFile(this.steps.files, fileId);
      const event = await this.steps.eventOf(fileId, eventId);
      const now = this.steps.clock.now();
      if (event.isLinked) {
        const forbidden = (["eventDate", "sourceAr", "sourceEn", "sourceUrl"] as const).filter((field) => changes[field] !== undefined);
        if (forbidden.length > 0) throw fieldInvalid(forbidden[0]!, "linked", "A linked event takes its date and source from the article");
        event.updateLinked(changes, now);
      } else {
        const { dateChanged } = event.updateManual(changes, now);
        if (dateChanged) {
          const others = (await this.steps.rows(loaded)).filter((row) => row.id !== eventId);
          event.moveTo(nextPositionOnDay(others, event.props.eventDate), now);
        }
      }
      await this.steps.events.save(event);
      await this.steps.audit.record({
        actorId: actor.id,
        action: "timeline_event_updated",
        entityType: "story_file",
        entityId: fileId,
        details: { eventId, fields: Object.keys(changes) },
      });
      return loaded;
    });
    await this.steps.refresh(file);
    return this.steps.entry(file, eventId);
  }
}

/** Moves an event up or down within its day (spec 05 §2.5). Returns the whole timeline. */
export class MoveTimelineEvent {
  private readonly steps: TimelineSteps;

  constructor(...deps: TimelineDeps) {
    this.steps = new TimelineSteps(...deps);
  }

  async execute(actor: Actor, fileId: string, eventId: string, direction: "up" | "down"): Promise<TimelineEntryAdmin[]> {
    requirePermission(actor, MANAGE_FILES);
    const file = await this.steps.tx.run(async () => {
      const loaded = await loadFile(this.steps.files, fileId);
      await this.steps.eventOf(fileId, eventId);
      const rows = await this.steps.rows(loaded);
      const positions = moveWithinDay(rows, eventId, direction);
      const now = this.steps.clock.now();
      const changed = rows.filter((row) => positions.has(row.id)).map((row) => row.event);
      changed.forEach((event) => event.moveTo(positions.get(event.props.id)!, now));
      await this.steps.events.savePositions(changed);
      await this.steps.audit.record({ actorId: actor.id, action: "timeline_event_moved", entityType: "story_file", entityId: fileId, details: { eventId, direction } });
      return loaded;
    });
    await this.steps.refresh(file);
    return this.steps.timeline(file);
  }
}

/** Deletes a manual event; a linked one is hidden instead (409 TIMELINE_EVENT_IS_LINKED). */
export class DeleteTimelineEvent {
  private readonly steps: TimelineSteps;

  constructor(...deps: TimelineDeps) {
    this.steps = new TimelineSteps(...deps);
  }

  async execute(actor: Actor, fileId: string, eventId: string): Promise<void> {
    requirePermission(actor, MANAGE_FILES);
    const file = await this.steps.tx.run(async () => {
      const loaded = await loadFile(this.steps.files, fileId);
      const event = await this.steps.eventOf(fileId, eventId);
      event.assertDeletable();
      await this.steps.events.delete(eventId);
      await this.steps.audit.record({ actorId: actor.id, action: "timeline_event_deleted", entityType: "story_file", entityId: fileId, details: { eventId } });
      return loaded;
    });
    await this.steps.refresh(file);
  }
}
