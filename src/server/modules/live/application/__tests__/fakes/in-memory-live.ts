import { BreakingAlert } from "../../../domain/breaking-alert";
import type { BreakingAlertRepository, BreakingListFilter } from "../../../domain/breaking-alert-repository";
import { HomePin, type Language } from "../../../domain/home-pin";
import type { HomePinRepository } from "../../../domain/home-pin-repository";
import type {
  BreakingNotifications,
  FailureReporter,
  LeadStoryArticleCard,
  LiveCoverageLookup,
  LiveCoverageSummary,
  PublishedArticles,
  StaffNames,
} from "../../ports/live-ports";

/** A copy, so a use case that throws after changing a pin doesn't change what is "stored". */
const copy = (pin: HomePin) => new HomePin({ ...pin.props });

export class InMemoryHomePinRepository implements HomePinRepository {
  rows = new Map<Language, HomePin>();

  async current(language: Language) {
    const found = this.rows.get(language);
    return found ? copy(found) : null;
  }
  async set(pin: HomePin) {
    this.rows.set(pin.props.language, copy(pin));
  }
  async remove(language: Language) {
    const found = this.rows.get(language);
    this.rows.delete(language);
    return found ?? null;
  }
}

type FakeArticle = LeadStoryArticleCard & { languages: Language[]; type: string };

/** Published articles; `add` in order of publishing, so the last added is the newest. */
export class FakePublishedArticles implements PublishedArticles {
  rows: FakeArticle[] = [];

  add(id: string, languages: Language[], publishedAt = new Date("2026-12-12T09:00:00Z"), type = "news") {
    this.rows.push({ articleId: id, slug: `article-${id}`, title: `Title ${id}`, publishedAt, languages, type });
  }

  /** As unpublishing or archiving: the article is no longer published in that language. */
  unpublish(id: string, language: Language) {
    const row = this.rows.find((candidate) => candidate.articleId === id);
    if (row) row.languages = row.languages.filter((candidate) => candidate !== language);
  }

  private card(row: FakeArticle): LeadStoryArticleCard {
    return { articleId: row.articleId, slug: row.slug, title: row.title, publishedAt: row.publishedAt, type: row.type };
  }

  async cardsByIds(input: { ids: readonly string[]; language: Language }) {
    return input.ids.flatMap((id) => {
      const row = this.rows.find((candidate) => candidate.articleId === id);
      return row?.languages.includes(input.language) ? [this.card(row)] : [];
    });
  }
  async search(input: { language: Language; q: string; limit: number; types?: readonly string[] }) {
    return [...this.rows]
      .reverse()
      .filter((row) => row.languages.includes(input.language) && row.title.toLowerCase().includes(input.q.toLowerCase()))
      .filter((row) => !input.types || input.types.includes(row.type))
      .slice(0, input.limit)
      .map((row) => this.card(row));
  }
}

/** A copy, so a use case that throws after changing a banner doesn't change what is "stored". */
const copyAlert = (alert: BreakingAlert) => new BreakingAlert({ ...alert.props });

export class InMemoryBreakingAlertRepository implements BreakingAlertRepository {
  rows: BreakingAlert[] = [];
  /** Languages locked with `findActive(…, { lock: true })`, in order. */
  locks: Language[] = [];

  async save(alert: BreakingAlert) {
    const others = this.rows.filter((row) => row.id !== alert.id);
    // As the EXCLUDE constraint: no two banners in one language may overlap.
    const overlap = others.find((row) => row.props.language === alert.props.language && row.props.startsAt < alert.props.endsAt && alert.props.startsAt < row.props.endsAt);
    if (overlap) throw new Error(`breaking_alert_one_per_language_excl: ${alert.id} overlaps ${overlap.id}`);
    this.rows = [...others, copyAlert(alert)];
  }
  async findById(id: string) {
    const found = this.rows.find((row) => row.id === id);
    return found ? copyAlert(found) : null;
  }
  async findActive(language: Language, now: Date, options: { lock?: boolean } = {}) {
    if (options.lock) this.locks.push(language);
    const found = this.rows.find((row) => row.props.language === language && row.isActiveAt(now));
    return found ? copyAlert(found) : null;
  }
  async findActiveByArticle(articleId: string, language: Language, now: Date) {
    const found = this.rows.find((row) => row.props.articleId === articleId && row.props.language === language && row.isActiveAt(now));
    return found ? copyAlert(found) : null;
  }
  async list(filter: BreakingListFilter) {
    const all = this.rows
      .filter((row) => !filter.language || row.props.language === filter.language)
      .sort((a, b) => b.props.startsAt.getTime() - a.props.startsAt.getTime());
    return { items: all.slice((filter.page - 1) * filter.pageSize, filter.page * filter.pageSize).map(copyAlert), total: all.length };
  }
}

export class FakeLiveCoverages implements LiveCoverageLookup {
  rows: LiveCoverageSummary[] = [];

  add(coverage: LiveCoverageSummary) {
    this.rows.push(coverage);
  }
  async byIds(ids: readonly string[]) {
    return this.rows.filter((row) => ids.includes(row.id));
  }
}

export class FakeStaffNames implements StaffNames {
  constructor(private readonly known: Record<string, string> = {}) {}

  async names(userIds: readonly string[]) {
    const result = new Map<string, string>();
    for (const id of userIds) {
      const name = this.known[id];
      if (name) result.set(id, name);
    }
    return result;
  }
}

export class RecordingBreakingNotifications implements BreakingNotifications {
  started: { id: string; language: Language; articleId: string | null }[] = [];

  async breakingStarted(alert: { id: string; language: Language; articleId: string | null }) {
    this.started.push(alert);
  }
}

export class RecordingFailures implements FailureReporter {
  reports: { error: unknown; context: Record<string, unknown> }[] = [];

  report(error: unknown, context: Record<string, unknown>) {
    this.reports.push({ error, context });
  }
}
