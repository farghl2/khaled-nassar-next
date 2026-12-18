/** Moves one item to another place: the list's drag and its up/down buttons (spec 10 §8). */
export function moveTo<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items];
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as T);
  return next;
}

/** The list with the change applied, as the server will answer: shown at once, rolled back on error (Rule 4). */
export function patchById<T extends { id: string }>(items: readonly T[] | undefined, id: string, change: Partial<T>): T[] | undefined {
  return items?.map((item) => (item.id === id ? { ...item, ...change } : item));
}

/** Only one review is pinned: pinning one unpins the rest; hiding unpins (spec 10 §3.2). */
export function applyDisplay<T extends { id: string; isVisible: boolean; isPinned: boolean }>(items: readonly T[] | undefined, id: string, change: { isVisible?: boolean; isPinned?: boolean }): T[] | undefined {
  return items?.map((item) => {
    if (item.id !== id) return change.isPinned ? { ...item, isPinned: false } : item;
    const isVisible = change.isVisible ?? item.isVisible;
    return { ...item, isVisible, isPinned: isVisible ? (change.isPinned ?? item.isPinned) : false };
  });
}
