/** Refreshes cached public pages after a write (F-S03). Never throws: a stale page must not undo a saved change. */
export interface PageRevalidator {
  revalidate(tags: readonly string[]): Promise<void>;
}
