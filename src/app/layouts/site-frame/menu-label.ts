import type { FrameMenuItem } from "@/shared/contracts/site-frame.contract";

/** A saved label, or the frame's own word for a built-in item (`words` is keyed by built-in item). */
export function menuLabel(item: FrameMenuItem, words: Readonly<Record<string, string>>): string {
  return item.label ?? words[item.key] ?? item.key;
}
