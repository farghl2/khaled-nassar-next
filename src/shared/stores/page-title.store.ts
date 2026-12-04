import { create } from "zustand";

interface PageTitleState {
  /** The page that set the title, so a page without a title never shows the one before it. */
  path: string | null;
  title: string | null;
  setTitle: (path: string, title: string) => void;
}

/** The current dashboard page's title. The page sets it; the shell's top bar shows it, as in the prototype. */
export const usePageTitleStore = create<PageTitleState>((set) => ({
  path: null,
  title: null,
  setTitle: (path, title) => set({ path, title }),
}));
