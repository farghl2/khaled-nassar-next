import { briefWhatsAppText } from "../domain/brief-whatsapp-text";
import type { BriefStatus, DailyBrief, Language } from "../domain/daily-brief";
import { briefUrl } from "./brief-support";
import type { BriefAudioSummary, BriefMedia, PublishedArticles } from "./ports/brief-ports";

/** What the dashboard shows (spec 06 §5 "Brief"). Dates are ISO strings, days YYYY-MM-DD. */

export type BriefItemView = {
  position: number;
  articleId: string | null;
  /** The linked article's published headline; null when it is no longer published in the brief's language. */
  articleTitle: string | null;
  articleSlug: string | null;
  whatHappened: string;
  whyItMatters: string;
  myTake: string | null;
};

export type BriefView = {
  id: string;
  language: Language;
  briefDate: string;
  status: BriefStatus;
  effectiveStatus: BriefStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  isLate: boolean;
  items: BriefItemView[];
  audio: BriefAudioSummary | null;
  version: string;
  /** What the journalist shares, once the brief is scheduled or published. */
  distribution: { publicUrl: string; whatsappText: string; audioUrl: string | null } | null;
  createdAt: string;
  updatedAt: string;
};

export type BriefListItem = {
  id: string;
  language: Language;
  briefDate: string;
  status: BriefStatus;
  effectiveStatus: BriefStatus;
  itemCount: number;
  scheduledAt: string | null;
  publishedAt: string | null;
  isLate: boolean;
  updatedAt: string;
};

const iso = (date: Date | null): string | null => date?.toISOString() ?? null;

export function toBriefListItem(brief: DailyBrief, now: Date): BriefListItem {
  const p = brief.props;
  return {
    id: p.id,
    language: p.language,
    briefDate: p.briefDate.value,
    status: p.status,
    effectiveStatus: brief.effectiveStatus(now),
    itemCount: p.items.length,
    scheduledAt: iso(p.scheduledAt),
    publishedAt: iso(p.publishedAt ?? (brief.isPublicAt(now) ? p.scheduledAt : null)),
    isLate: brief.isLateAt(now),
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** Builds the dashboard's view of a brief: linked article headlines, the audio and the distribution card. */
export class BriefViews {
  constructor(
    private readonly articles: PublishedArticles,
    private readonly media: BriefMedia,
    private readonly siteUrl: string,
  ) {}

  async view(brief: DailyBrief, now: Date): Promise<BriefView> {
    const p = brief.props;
    const linkedIds = p.items.flatMap((item) => (item.props.articleId ? [item.props.articleId] : []));
    const cards = new Map((linkedIds.length > 0 ? await this.articles.cardsByIds({ ids: linkedIds, language: p.language }) : []).map((card) => [card.articleId, card]));
    const audio = p.audioMediaId ? await this.media.audio(p.audioMediaId) : null;
    const publicUrl = briefUrl(this.siteUrl, brief);
    const shareable = p.status !== "draft";
    return {
      ...toBriefListItem(brief, now),
      items: p.items.map(({ props: item }) => {
        const card = item.articleId ? cards.get(item.articleId) : undefined;
        return { ...item, articleTitle: card?.title ?? null, articleSlug: card?.slug ?? null };
      }),
      audio,
      version: brief.version,
      distribution: shareable
        ? { publicUrl, whatsappText: briefWhatsAppText({ language: p.language, briefDate: p.briefDate, items: p.items.map((item) => item.props), publicUrl }), audioUrl: audio?.url ?? null }
        : null,
      createdAt: p.createdAt.toISOString(),
    };
  }
}
