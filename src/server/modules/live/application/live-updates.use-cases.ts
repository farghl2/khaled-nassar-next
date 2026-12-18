import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { LiveUpdate } from "../domain/live-coverage";
import type { LiveCoverageRepository } from "../domain/live-coverage-repository";
import { LiveUpdateNotFoundError } from "../domain/live-errors";
import { assertImage, liveTags, loadCoverage, updateViews, type LiveUpdateView } from "./live-views";
import { MANAGE_LIVE } from "./permissions";
import type { LiveMedia, LiveNotifications } from "./ports/live-ports";

/** Everything the update use cases share. */
type Deps = {
  coverages: LiveCoverageRepository;
  media: LiveMedia;
  pages: PageRevalidator;
  audit: AuditLog;
  tx: TransactionRunner;
  clock: ClockPort;
};

const updateDetails = (update: LiveUpdate) => ({ coverageId: update.props.coverageId, text: update.props.text, isKey: update.props.isKey, imageId: update.props.imageId });

/**
 * Post an update from the phone (A-LIVE-02, spec 06 §4.2). `clientId` is made on the phone: a retry with the
 * same id returns the first update unchanged (`created: false`), so a weak connection never posts twice.
 */
export class PostLiveUpdate {
  constructor(
    private readonly deps: Deps,
    private readonly notifications: LiveNotifications,
    private readonly ids: IdGenerator,
  ) {}

  async execute(actor: Actor, input: { coverageId: string; clientId: string; text: string; imageId?: string | null; isKey?: boolean }): Promise<{ update: LiveUpdateView; created: boolean }> {
    requirePermission(actor, MANAGE_LIVE);
    const { coverages, media, pages, audit, tx, clock } = this.deps;
    const coverage = await loadCoverage(coverages, input.coverageId);
    const repeat = await coverages.findUpdateByClientId(input.clientId);
    if (repeat && repeat.props.coverageId === coverage.id) return { update: (await updateViews(media, [repeat], coverage.props.language))[0]!, created: false };

    await assertImage(media, input.imageId);
    const update = LiveUpdate.post({ id: this.ids.newId(), coverage, clientId: input.clientId, text: input.text, imageId: input.imageId ?? null, isKey: input.isKey ?? false, postedBy: actor.id, now: clock.now() });
    await tx.run(async () => {
      await coverages.saveUpdate(update);
      await coverages.save(coverage);
      await media.recordImage(update.id, update.props.imageId ? [update.props.imageId] : []);
      await audit.record({ actorId: actor.id, action: "live_update_posted", entityType: "live_update", entityId: update.id, details: updateDetails(update) });
    });
    await pages.revalidate(liveTags(coverage));
    if (update.props.isKey) await this.notifications.keyLiveUpdatePosted({ id: update.id, coverageId: coverage.id, language: coverage.props.language });
    return { update: (await updateViews(media, [update], coverage.props.language))[0]!, created: true };
  }
}

async function loadUpdate(coverages: LiveCoverageRepository, coverageId: string, updateId: string): Promise<LiveUpdate> {
  const update = await coverages.findUpdate(coverageId, updateId);
  if (!update) throw new LiveUpdateNotFoundError();
  return update;
}

/** Fix an update's text, photo or "key" mark; readers see "تحدّث" (spec 06 §4.2 EditLiveUpdate). */
export class EditLiveUpdate {
  constructor(private readonly deps: Deps) {}

  async execute(actor: Actor, input: { coverageId: string; updateId: string; text?: string; imageId?: string | null; isKey?: boolean }): Promise<LiveUpdateView> {
    requirePermission(actor, MANAGE_LIVE);
    const { coverages, media, pages, audit, tx, clock } = this.deps;
    const coverage = await loadCoverage(coverages, input.coverageId);
    const update = await loadUpdate(coverages, coverage.id, input.updateId);
    const before = updateDetails(update);
    if (input.imageId) await assertImage(media, input.imageId);
    update.edit(coverage, { text: input.text, imageId: input.imageId, isKey: input.isKey }, clock.now());
    await tx.run(async () => {
      await coverages.saveUpdate(update);
      await coverages.save(coverage);
      await media.recordImage(update.id, update.props.imageId ? [update.props.imageId] : []);
      await audit.record({ actorId: actor.id, action: "live_update_edited", entityType: "live_update", entityId: update.id, details: { before, after: updateDetails(update) } });
    });
    await pages.revalidate(liveTags(coverage));
    return (await updateViews(media, [update], coverage.props.language))[0]!;
  }
}

/** Remove an update while the coverage is live; the audit entry keeps its text. */
export class DeleteLiveUpdate {
  constructor(private readonly deps: Deps) {}

  async execute(actor: Actor, input: { coverageId: string; updateId: string }): Promise<void> {
    requirePermission(actor, MANAGE_LIVE);
    const { coverages, media, pages, audit, tx, clock } = this.deps;
    const coverage = await loadCoverage(coverages, input.coverageId);
    const update = await loadUpdate(coverages, coverage.id, input.updateId);
    coverage.assertLive();
    coverage.touch(clock.now());
    await tx.run(async () => {
      await media.recordImage(update.id, []);
      await coverages.deleteUpdate(update.id);
      await coverages.save(coverage);
      await audit.record({ actorId: actor.id, action: "live_update_deleted", entityType: "live_update", entityId: update.id, details: updateDetails(update) });
    });
    await pages.revalidate(liveTags(coverage));
  }
}

export type LiveUpdateDeps = Deps;
