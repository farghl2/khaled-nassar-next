import type { BreakingAlert } from "./breaking-alert";
import type { Language } from "./home-pin";

export type BreakingListFilter = { language?: Language; page: number; pageSize: number };

/** `breaking_alert` (spec 06 §4.3). Rows are kept after they end: reads decide what is active (ADR 016). */
export interface BreakingAlertRepository {
  /** Inserts a new banner or updates an existing one (its end and live coverage). */
  save(alert: BreakingAlert): Promise<void>;
  findById(id: string): Promise<BreakingAlert | null>;
  /**
   * The banner active at `now` in the language. With `lock`, inside a transaction, it also locks the
   * language's banners until the transaction ends, so two replaces at once run one after the other.
   */
  findActive(language: Language, now: Date, options?: { lock?: boolean }): Promise<BreakingAlert | null>;
  /** The banner active at `now` that points to this article in that language. */
  findActiveByArticle(articleId: string, language: Language, now: Date): Promise<BreakingAlert | null>;
  /** Newest start first. */
  list(filter: BreakingListFilter): Promise<{ items: BreakingAlert[]; total: number }>;
}
