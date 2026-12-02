import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import { Tag, type TagKind } from "../domain/tag";
import type { TagRepository } from "../domain/tag-repository";
import { toTagAdmin, type TagAdmin } from "./admin-views";
import { CREATE_TAG } from "./permissions";
import type { SlugRedirects } from "./ports/slug-redirects.port";
import { assertSlugFree } from "./slug-availability";
import { assertTagNamesFree } from "./tag-names";

export type CreateTagInput = { nameAr: string; nameEn: string; kind?: TagKind; slug: string; wikidataId?: string | null };

/** Adds a tag; writers can do it from the editor (spec 04 §2.1, §2.7). No page shows a tag until an article has it. */
export class CreateTag {
  constructor(
    private readonly tags: TagRepository,
    private readonly redirects: SlugRedirects,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly ids: IdGenerator,
  ) {}

  async execute(actor: Actor, input: CreateTagInput): Promise<TagAdmin> {
    requireAnyPermission(actor, CREATE_TAG);
    const tag = await this.tx.run(async () => {
      const created = Tag.create({ id: this.ids.newId(), ...input, now: this.clock.now() });
      await assertTagNamesFree(this.tags, created);
      await assertSlugFree("tags", created.props.slug, this.tags, this.redirects);
      await this.tags.save(created);
      await this.audit.record({ actorId: actor.id, action: "tag_created", entityType: "tag", entityId: created.props.id, details: { slug: created.props.slug } });
      return created;
    });
    return toTagAdmin(tag);
  }
}
