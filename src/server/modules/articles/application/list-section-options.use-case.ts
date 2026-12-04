import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleTaxonomy } from "./ports/article-ports";

/** Section choices for article forms (quick publish, A-QUICK-01): anyone who writes, publishes or posts breaking news. */
export class ListSectionOptions {
  constructor(private readonly taxonomy: ArticleTaxonomy) {}

  async execute(actor: Actor): Promise<{ id: string; nameAr: string; nameEn: string }[]> {
    requireAnyPermission(actor, ["draft", "publish", "breaking"]);
    return (await this.taxonomy.listSections()).map(({ id, nameAr, nameEn }) => ({ id, nameAr, nameEn }));
  }
}
