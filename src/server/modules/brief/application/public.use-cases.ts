import type { ClockPort } from "@/server/platform/clock/clock.port";
import { BriefDate } from "../domain/brief-date";
import type { BriefRepository } from "../domain/brief-repository";
import type { DailyBrief, Language } from "../domain/daily-brief";
import type { BriefMedia, BriefSettings, PublishedArticles } from "./ports/brief-ports";

/**
 * What readers see of the brief (R-BRIEF-01, R-BRIEF-02, spec 06 §4.1). A brief is public when published, or
 * scheduled and its time has come, whether or not a job has run (§2.7 A). Dates are ISO strings, days YYYY-MM-DD.
 */

export type PublicBriefItem = {
  position: number;
  whatHappened: string;
  whyItMatters: string;
  myTake: string | null;
  /** "Continue reading", only while the article is published in the brief's language. */
  article: { slug: string; title: string } | null;
};

export type PublicBriefAudio = { url: string; durationSeconds: number | null };

export type PublicBriefView = {
  language: Language;
  briefDate: string;
  /** False when today's brief isn't out yet and this is the latest one (F-R05 B1). */
  isToday: boolean;
  publishedAt: string;
  updatedAt: string;
  items: PublicBriefItem[];
  audio: PublicBriefAudio | null;
};

export type GetPublicBriefResult = {
  brief: PublicBriefView | null;
  /** When today's brief usually goes out ("HH:mm", Kuwait time), for "today's brief comes out at 7:00". */
  usualTime: string;
  /** The next scheduled brief in this language: the cached page must change then (spec 06 §7). */
  nextChangeAt: string | null;
};

export type HomeBriefView = { briefDate: string; isToday: boolean; lines: string[]; itemCount: number; audio: PublicBriefAudio | null };

/** A day typed into the address bar: null when it isn't a real day in the brief range. */
function dayOrNull(value: string, now: Date): BriefDate | null {
  try {
    return BriefDate.parse(value, now);
  } catch {
    return null;
  }
}

async function publicAudio(media: BriefMedia, brief: DailyBrief): Promise<PublicBriefAudio | null> {
  if (!brief.props.audioMediaId) return null;
  const audio = await media.audio(brief.props.audioMediaId);
  return audio?.status === "ready" && audio.url ? { url: audio.url, durationSeconds: audio.durationSeconds } : null;
}

async function nextChangeAt(briefs: BriefRepository, language: Language, now: Date): Promise<string | null> {
  return (await briefs.nextScheduledAt(language, now))?.toISOString() ?? null;
}

/** `/{lang}/brief` (no day: today's, else the latest) and `/{lang}/brief/{yyyy-mm-dd}`. */
export class GetPublicBrief {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly articles: PublishedArticles,
    private readonly media: BriefMedia,
    private readonly settings: BriefSettings,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { language: Language; date?: string }): Promise<GetPublicBriefResult> {
    const now = this.clock.now();
    const day = input.date === undefined ? null : dayOrNull(input.date, now);
    const brief = input.date !== undefined && !day ? null : await this.briefs.findPublic(input.language, day, now);
    return {
      brief: brief ? await this.view(brief, now) : null,
      usualTime: await this.settings.usualTime(),
      nextChangeAt: await nextChangeAt(this.briefs, input.language, now),
    };
  }

  private async view(brief: DailyBrief, now: Date): Promise<PublicBriefView> {
    const p = brief.props;
    const linked = p.items.flatMap((item) => (item.props.articleId ? [item.props.articleId] : []));
    const cards = new Map((linked.length > 0 ? await this.articles.cardsByIds({ ids: linked, language: p.language }) : []).map((card) => [card.articleId, card]));
    return {
      language: p.language,
      briefDate: p.briefDate.value,
      isToday: p.briefDate.value === BriefDate.today(now).value,
      publishedAt: (p.publishedAt ?? p.scheduledAt ?? p.updatedAt).toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      items: p.items.map(({ props: item }) => {
        const card = item.articleId ? cards.get(item.articleId) : undefined;
        return {
          position: item.position,
          whatHappened: item.whatHappened,
          whyItMatters: item.whyItMatters,
          myTake: item.myTake,
          article: card ? { slug: card.slug, title: card.title } : null,
        };
      }),
      audio: await publicAudio(this.media, brief),
    };
  }
}

/** The home page's brief block: today's brief, else the latest labelled with its date (F-R04). */
export class GetHomeBrief {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly media: BriefMedia,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { language: Language }): Promise<{ brief: HomeBriefView | null; nextChangeAt: string | null }> {
    const now = this.clock.now();
    const brief = await this.briefs.findPublic(input.language, null, now);
    return {
      brief: brief
        ? {
            briefDate: brief.props.briefDate.value,
            isToday: brief.props.briefDate.value === BriefDate.today(now).value,
            lines: brief.props.items.map((item) => item.props.whatHappened),
            itemCount: brief.props.items.length,
            audio: await publicAudio(this.media, brief),
          }
        : null,
      nextChangeAt: await nextChangeAt(this.briefs, input.language, now),
    };
  }
}

const ARCHIVE_PAGE_SIZE = 30;

export type PublicBriefArchive = {
  items: { briefDate: string; itemCount: number }[];
  meta: { page: number; pageSize: number; total: number };
  /** The next scheduled brief in this language: it joins the archive then. */
  nextChangeAt: string | null;
};

/**
 * `/{lang}/brief/archive`: public briefs in the language, newest first, 30 a page (R-BRIEF-02). A scheduled
 * brief joins the list at its time, so the archive's cache ends at `nextChangeAt` too (spec 06 §7).
 */
export class ListPublicBriefs {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { language: Language; page: number }): Promise<PublicBriefArchive> {
    const now = this.clock.now();
    const { items, total } = await this.briefs.listPublic(input.language, now, { page: input.page, pageSize: ARCHIVE_PAGE_SIZE });
    return {
      items: items.map((brief) => ({ briefDate: brief.props.briefDate.value, itemCount: brief.props.items.length })),
      meta: { page: input.page, pageSize: ARCHIVE_PAGE_SIZE, total },
      nextChangeAt: await nextChangeAt(this.briefs, input.language, now),
    };
  }
}

const SITEMAP_PAGE_SIZE = 500;

/** Sitemap entries for every public brief in the language; last modified is the brief's `updatedAt` (T-SEO-01). */
export class ListBriefSitemapEntries {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { language: Language }): Promise<{ briefDate: string; lastModified: Date }[]> {
    const now = this.clock.now();
    const entries: { briefDate: string; lastModified: Date }[] = [];
    for (let page = 1; ; page += 1) {
      const { items, total } = await this.briefs.listPublic(input.language, now, { page, pageSize: SITEMAP_PAGE_SIZE });
      entries.push(...items.map((brief) => ({ briefDate: brief.props.briefDate.value, lastModified: brief.props.updatedAt })));
      if (page * SITEMAP_PAGE_SIZE >= total) return entries;
    }
  }
}
