import { InvalidInputError } from "@/server/platform/errors/application-errors";
import type { BriefDate } from "../../../domain/brief-date";
import type { BriefListFilter, BriefRepository } from "../../../domain/brief-repository";
import { BriefChangedError } from "../../../domain/brief-errors";
import { DailyBrief, type Language } from "../../../domain/daily-brief";
import type {
  BriefArticleCard,
  BriefArticleOption,
  BriefArticlePrefill,
  BriefAudioSummary,
  BriefChecklist,
  BriefMedia,
  BriefSettings,
  ChecklistAnswer,
  MediaCheck,
  PublicRefresh,
  PublishedArticles,
  ReaderNotifications,
  SearchEngines,
} from "../../ports/brief-ports";

/** A copy, so a use case that throws after changing a brief doesn't change what is "stored". */
const copy = (brief: DailyBrief) => new DailyBrief({ ...brief.props, items: [...brief.props.items] });

const LANGUAGE_ORDER: Record<Language, number> = { ar: 0, en: 1 };
const newestFirst = (a: DailyBrief, b: DailyBrief) =>
  b.props.briefDate.value.localeCompare(a.props.briefDate.value) || LANGUAGE_ORDER[a.props.language] - LANGUAGE_ORDER[b.props.language];

export class InMemoryBriefRepository implements BriefRepository {
  rows = new Map<string, DailyBrief>();
  /** Rows a running PublishDueBriefs holds, as FOR UPDATE SKIP LOCKED would; saving the row releases it. */
  locked = new Set<string>();

  async findById(id: string) {
    const found = this.rows.get(id);
    return found ? copy(found) : null;
  }
  async findByLanguageAndDate(language: Language, date: BriefDate) {
    const found = [...this.rows.values()].find((b) => b.props.language === language && b.props.briefDate.value === date.value);
    return found ? copy(found) : null;
  }
  async list(filter: BriefListFilter) {
    const matching = [...this.rows.values()]
      .filter((b) => !filter.language || b.props.language === filter.language)
      .filter((b) => !filter.status || b.props.status === filter.status)
      .filter((b) => !filter.date || b.props.briefDate.value === filter.date.value)
      .sort(newestFirst);
    const start = (filter.page - 1) * filter.pageSize;
    return { items: matching.slice(start, start + filter.pageSize).map(copy), total: matching.length };
  }
  async findDue(now: Date, options: { ids?: readonly string[]; limit: number }) {
    const due = [...this.rows.values()]
      .filter((b) => b.props.status === "scheduled" && b.props.scheduledAt! <= now && !this.locked.has(b.id))
      .filter((b) => !options.ids || options.ids.includes(b.id))
      .sort((a, b) => a.props.scheduledAt!.getTime() - b.props.scheduledAt!.getTime())
      .slice(0, options.limit);
    due.forEach((b) => this.locked.add(b.id));
    return due.map(copy);
  }
  async findPublic(language: Language, date: BriefDate | null, now: Date) {
    const found = [...this.rows.values()]
      .filter((b) => b.props.language === language && b.isPublicAt(now))
      .filter((b) => !date || b.props.briefDate.value === date.value)
      .sort(newestFirst)[0];
    return found ? copy(found) : null;
  }
  async listPublic(language: Language, now: Date, page: { page: number; pageSize: number }) {
    const matching = [...this.rows.values()].filter((b) => b.props.language === language && b.isPublicAt(now)).sort(newestFirst);
    const start = (page.page - 1) * page.pageSize;
    return { items: matching.slice(start, start + page.pageSize).map(copy), total: matching.length };
  }
  async nextScheduledAt(language: Language, now: Date) {
    const times = [...this.rows.values()]
      .filter((b) => b.props.language === language && b.props.status === "scheduled" && b.props.scheduledAt! > now)
      .map((b) => b.props.scheduledAt!.getTime());
    return times.length > 0 ? new Date(Math.min(...times)) : null;
  }
  async save(brief: DailyBrief, options: { expectedVersion?: Date } = {}) {
    const stored = this.rows.get(brief.id);
    if (stored && options.expectedVersion && stored.props.updatedAt.getTime() !== options.expectedVersion.getTime()) throw new BriefChangedError();
    const duplicate = [...this.rows.values()].some(
      (b) => b.id !== brief.id && b.props.language === brief.props.language && b.props.briefDate.value === brief.props.briefDate.value,
    );
    if (duplicate) throw new Error("UNIQUE (language, brief_date)");
    this.rows.set(brief.id, copy(brief));
    this.locked.delete(brief.id);
  }
  async delete(id: string) {
    this.rows.delete(id);
  }
}

type FakeArticle = BriefArticleCard & { languages: Language[]; prefill: BriefArticlePrefill };

export class FakePublishedArticles implements PublishedArticles {
  rows = new Map<string, FakeArticle>();

  add(id: string, languages: Language[], prefill: BriefArticlePrefill = { whatHappened: [`First point ${id}`, "Second point"], whyItMatters: `Matters ${id}` }) {
    this.rows.set(id, { articleId: id, slug: `article-${id}`, title: `Title ${id}`, type: "news", publishedAt: new Date("2026-11-30T09:00:00Z"), languages, prefill });
  }

  private card(row: FakeArticle): BriefArticleCard {
    return { articleId: row.articleId, slug: row.slug, title: row.title, type: row.type, publishedAt: row.publishedAt };
  }

  async cardsByIds(input: { ids: readonly string[]; language: Language }) {
    return input.ids.flatMap((id) => {
      const row = this.rows.get(id);
      return row?.languages.includes(input.language) ? [this.card(row)] : [];
    });
  }
  async search(input: { language: Language; q: string; limit: number }): Promise<BriefArticleOption[]> {
    return [...this.rows.values()]
      .filter((row) => row.languages.includes(input.language) && row.title.toLowerCase().includes(input.q.toLowerCase()))
      .slice(0, input.limit)
      .map((row) => ({ ...this.card(row), prefill: row.prefill }));
  }
  async briefPrefill(input: { articleId: string; language: Language }) {
    const row = this.rows.get(input.articleId);
    return row?.languages.includes(input.language) ? row.prefill : null;
  }
}

/** Question ids of the fake breaking list (uuids, as the contract wants). */
export const SOURCES_QUESTION = "01950000-0000-7000-8000-0000000000c1";
export const RISKY_QUESTION = "01950000-0000-7000-8000-0000000000c2";
export const NAMES_QUESTION = "01950000-0000-7000-8000-0000000000c3";

/** Spec 03's breaking list as three questions; answering "yes" to the risky one is risky. */
export class FakeBriefChecklist implements BriefChecklist {
  static readonly QUESTIONS = [SOURCES_QUESTION, RISKY_QUESTION, NAMES_QUESTION];

  async check(input: { answers: readonly ChecklistAnswer[]; confirmRisky: boolean }) {
    const byId = new Map(input.answers.map((answer) => [answer.questionId, answer.answer]));
    if (FakeBriefChecklist.QUESTIONS.some((id) => !byId.has(id))) {
      throw new InvalidInputError("ARTICLE_CHECKLIST_INCOMPLETE", "Answer every checklist question", { checklist: ["incomplete"] });
    }
    const risky = byId.get(RISKY_QUESTION) === true;
    if (risky && !input.confirmRisky) throw new InvalidInputError("ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED", "Confirm", { confirmRisky: ["required"] });
    return { answers: FakeBriefChecklist.QUESTIONS.map((id) => ({ questionId: id, answer: byId.get(id)!, questionTextAr: `${id} ar`, questionTextEn: `${id} en` })), risky };
  }
}

/** Answers for every question; `risky` answers the risky one with "yes". */
export function checklistAnswers(risky = false): ChecklistAnswer[] {
  return FakeBriefChecklist.QUESTIONS.map((id) => ({ questionId: id, answer: id === RISKY_QUESTION ? risky : true }));
}

export class FakeBriefMedia implements BriefMedia {
  checks = new Map<string, MediaCheck>();
  audios = new Map<string, BriefAudioSummary>();
  usage = new Map<string, string[]>();

  addAudio(mediaId: string, bytes: number) {
    this.audios.set(mediaId, { mediaId, status: "ready", bytes, durationSeconds: 120, url: `https://media.test/${mediaId}.mp3` });
  }

  async checkAudio(mediaId: string): Promise<MediaCheck> {
    return this.checks.get(mediaId) ?? (this.audios.has(mediaId) ? { ok: true } : { ok: false, reason: "not_found" });
  }
  async audio(mediaId: string) {
    return this.audios.get(mediaId) ?? null;
  }
  async recordAudio(briefId: string, mediaIds: readonly string[]) {
    this.usage.set(briefId, [...mediaIds]);
  }
}

export class RecordingRefresh implements PublicRefresh {
  tags: string[] = [];

  async refresh(tags: readonly string[]) {
    this.tags.push(...tags);
    return { ok: true };
  }
}

export class RecordingSearchEngines implements SearchEngines {
  urls: string[] = [];

  async submit(urls: readonly string[]) {
    this.urls.push(...urls);
  }
}

export class RecordingReaderNotifications implements ReaderNotifications {
  published: { id: string; language: Language; briefDate: string }[] = [];

  async briefPublished(brief: { id: string; language: Language; briefDate: string }) {
    this.published.push(brief);
  }
}

export class FixedBriefSettings implements BriefSettings {
  constructor(public time = "07:00") {}

  async usualTime() {
    return this.time;
  }
}
