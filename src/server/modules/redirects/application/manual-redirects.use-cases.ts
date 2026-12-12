import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { normaliseFromPath, normaliseToPath, sitePathOf } from "../domain/manual-redirect";
import type { Redirect } from "../domain/redirect";
import { RedirectDuplicateError, RedirectLoopError, RedirectNotFoundError, RedirectShadowsLivePageError } from "../domain/redirect-errors";
import type { RedirectRepository, RedirectRow } from "../domain/redirect-repository";

/** Manual redirects need SEO settings (A-SITE-06). */
const EDIT_REDIRECTS = "siteSeo" as const;

/** Does this site path still open a page (an article, section, file, static page…)? */
export interface LivePages {
  isLive(path: string): Promise<boolean>;
}

export type RedirectView = { id: string; fromPath: string; toPath: string; isAutomatic: boolean; createdAt: string };

const view = (row: RedirectRow): RedirectView => ({ id: row.id, fromPath: row.fromPath, toPath: row.toPath, isAutomatic: row.isAutomatic, createdAt: row.createdAt.toISOString() });

/** A chain is never longer than the table; this stops a corrupted cycle from looping forever. */
const MAX_HOPS = 50;

/**
 * Where a target finally lands after following existing redirects (spec 08 §3.5: chains are collapsed),
 * refusing any path that leads back to `fromPath`.
 */
async function finalTarget(redirects: RedirectRepository, fromPath: string, toPath: string): Promise<string> {
  let target = toPath;
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const path = sitePathOf(target);
    if (path === null) return target;
    if (path === fromPath) throw new RedirectLoopError();
    const next = await redirects.findByFromPath(path);
    if (!next) return target;
    target = next.toPath;
  }
  throw new RedirectLoopError();
}

/** Points the row at its final target and every row that ended at `fromPath` there too (no chains). */
async function store(redirects: RedirectRepository, redirect: Redirect): Promise<Redirect> {
  const toPath = await finalTarget(redirects, redirect.fromPath, redirect.toPath);
  const stored = { ...redirect, toPath };
  await redirects.upsert(stored);
  await redirects.repointTo(redirect.fromPath, toPath);
  return stored;
}

/** The redirects screen (spec 08 §4 ListRedirects). */
export class ListRedirects {
  constructor(private readonly redirects: RedirectRepository) {}

  async execute(actor: Actor, input: { q?: string; automatic?: boolean; page: number; pageSize: number }) {
    requirePermission(actor, EDIT_REDIRECTS);
    const { items, total } = await this.redirects.list(input);
    return { items: items.map(view), meta: { page: input.page, pageSize: input.pageSize, total } };
  }
}

abstract class RedirectWrite {
  constructor(
    protected readonly redirects: RedirectRepository,
    protected readonly revalidator: PageRevalidator,
    protected readonly audit: AuditLog,
    protected readonly tx: TransactionRunner,
  ) {}

  protected async done<Result>(result: Result): Promise<Result> {
    await this.revalidator.revalidate([CACHE_TAGS.redirects]);
    return result;
  }

  protected async row(id: string): Promise<RedirectRow> {
    const found = await this.redirects.findById(id);
    if (!found) throw new RedirectNotFoundError();
    return found;
  }
}

/** Adds a redirect by hand (spec 08 §3.5). */
export class AddManualRedirect extends RedirectWrite {
  constructor(
    redirects: RedirectRepository,
    private readonly livePages: LivePages,
    revalidator: PageRevalidator,
    audit: AuditLog,
    tx: TransactionRunner,
    private readonly ids: IdGenerator,
  ) {
    super(redirects, revalidator, audit, tx);
  }

  async execute(actor: Actor, input: { fromPath: string; toPath: string }): Promise<RedirectView> {
    requirePermission(actor, EDIT_REDIRECTS);
    const fromPath = normaliseFromPath(input.fromPath);
    const toPath = normaliseToPath(input.toPath);
    if (sitePathOf(toPath) === fromPath) throw new RedirectLoopError();
    const id = await this.tx.run(async () => {
      if (await this.redirects.findByFromPath(fromPath)) throw new RedirectDuplicateError();
      if (await this.livePages.isLive(fromPath)) throw new RedirectShadowsLivePageError();
      const stored = await store(this.redirects, { id: this.ids.newId(), fromPath, toPath, isAutomatic: false, createdBy: actor.id });
      await this.audit.record({ actorId: actor.id, action: "redirect_added", entityType: "redirect", entityId: stored.id, details: { fromPath, toPath: stored.toPath } });
      return stored.id;
    });
    return this.done(view(await this.row(id)));
  }
}

/** Changes where a redirect goes; automatic rows too (the screen warns first). */
export class UpdateRedirect extends RedirectWrite {
  async execute(actor: Actor, input: { id: string; toPath: string }): Promise<RedirectView> {
    requirePermission(actor, EDIT_REDIRECTS);
    const toPath = normaliseToPath(input.toPath);
    await this.tx.run(async () => {
      const current = await this.redirects.findById(input.id);
      if (!current) throw new RedirectNotFoundError();
      if (sitePathOf(toPath) === current.fromPath) throw new RedirectLoopError();
      const stored = await store(this.redirects, { ...current, toPath });
      await this.audit.record({ actorId: actor.id, action: "redirect_updated", entityType: "redirect", entityId: current.id, details: { fromPath: current.fromPath, from: current.toPath, to: stored.toPath } });
    });
    return this.done(view(await this.row(input.id)));
  }
}

/** Deletes a redirect: the old link stops working (the screen warns for automatic rows). */
export class DeleteRedirect extends RedirectWrite {
  async execute(actor: Actor, input: { id: string }): Promise<void> {
    requirePermission(actor, EDIT_REDIRECTS);
    await this.tx.run(async () => {
      const current = await this.redirects.findById(input.id);
      if (!current) throw new RedirectNotFoundError();
      await this.redirects.deleteById(current.id);
      await this.audit.record({ actorId: actor.id, action: "redirect_deleted", entityType: "redirect", entityId: current.id, details: { fromPath: current.fromPath, toPath: current.toPath, isAutomatic: current.isAutomatic } });
    });
    await this.done(undefined);
  }
}
