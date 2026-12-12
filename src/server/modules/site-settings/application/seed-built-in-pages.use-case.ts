import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { Page, type BuiltInPageKind, type PageBlock, type PageContent } from "../domain/page";
import type { PageRepository } from "../domain/repositories";

const heading = (text: string): PageBlock => ({ type: "heading", level: 2, content: [{ text }] });

/** Titles and headings to fill (spec 08 §6). The journalist writes the text; nothing is published by the seed. */
const DRAFTS: Record<Exclude<BuiltInPageKind, "advertise">, PageContent> = {
  editorial: {
    titleAr: "السياسة التحريرية",
    titleEn: "Editorial policy",
    bodyAr: [heading("كيف نختار الأخبار"), heading("المصادر والتحقق"), heading("الرأي والخبر")],
    bodyEn: [heading("How we choose stories"), heading("Sources and verification"), heading("Opinion and news")],
  },
  corrections: {
    titleAr: "سياسة التصحيحات",
    titleEn: "Corrections policy",
    bodyAr: [heading("متى نصحح"), heading("كيف تبلغنا عن خطأ")],
    bodyEn: [heading("When we correct"), heading("How to report a mistake")],
  },
  privacy: {
    titleAr: "سياسة الخصوصية",
    titleEn: "Privacy policy",
    bodyAr: [heading("ما نجمعه"), heading("Google Analytics"), heading("اختياراتك")],
    bodyEn: [heading("What we collect"), heading("Google Analytics"), heading("Your choices")],
  },
  contact: { titleAr: "تواصل معنا", titleEn: "Contact", bodyAr: [], bodyEn: [] },
  credits: { titleAr: "حقوق الصور", titleEn: "Photo credits", bodyAr: [], bodyEn: [] },
};

/**
 * Runs on every deploy (`pnpm db:sync-catalog`): adds each built-in page that doesn't exist yet as a
 * draft. Existing pages are never touched, so a deploy never overwrites the journalist's text. The
 * advertise page is created by hand in phase 3.
 */
export class SeedBuiltInPages {
  constructor(
    private readonly pages: PageRepository,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<BuiltInPageKind[]> {
    const added: BuiltInPageKind[] = [];
    for (const [kind, content] of Object.entries(DRAFTS) as [Exclude<BuiltInPageKind, "advertise">, PageContent][]) {
      if (await this.pages.findLiveByKind(kind)) continue;
      await this.pages.save(Page.seedBuiltIn({ id: this.ids.newId(), kind, content, now: this.clock.now() }));
      added.push(kind);
    }
    return added;
  }
}
