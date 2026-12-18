/**
 * One kind of reader data that "Find and delete reader data" searches (spec 09 §3.5, §3.7). Contact messages
 * now; reader questions and email subscribers in phase 2, proofreading requests in spec 10, supporters later.
 */
export type ReaderDataKind = "contact_message" | "proofreading_request";

export type ReaderDataTerm = {
  /** The contact as stored: an email lowercased or a phone as +digits, or the text as typed. */
  contacts: readonly string[];
  /** Part of a name, any case; null when the term is an email or a phone. */
  name: string | null;
};

export type ReaderDataMatch = { kind: ReaderDataKind; id: string; summary: string; createdAt: Date };

export interface ReaderDataProvider {
  readonly kind: ReaderDataKind;
  find(term: ReaderDataTerm, limit: number): Promise<ReaderDataMatch[]>;
  /** Deletes these rows (and their files); returns how many were deleted. Joins the caller's transaction. */
  delete(ids: readonly string[]): Promise<number>;
}
