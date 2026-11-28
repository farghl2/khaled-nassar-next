import { create } from "zustand";

export interface AppError {
  id: string;
  message: string;
  statusCode?: number;
  code?: string;
  fieldErrors?: Record<string, string[]>;
  source?: string;
  timestamp: number;
}

interface ErrorStoreState {
  latestError: AppError | null;
  errors: AppError[];
  setError: (error: Omit<AppError, "id" | "timestamp">) => void;
  clearError: () => void;
  removeError: (id: string) => void;
}

const MAX_ERRORS = 10;

/** The one place frontend errors go (CLAUDE.md Rule 5). Keeps the latest 10. */
export const useErrorStore = create<ErrorStoreState>((set) => ({
  latestError: null,
  errors: [],
  setError: (error) => {
    const entry: AppError = { ...error, id: crypto.randomUUID(), timestamp: Date.now() };
    set((state) => ({ latestError: entry, errors: [entry, ...state.errors].slice(0, MAX_ERRORS) }));
  },
  clearError: () => set({ latestError: null }),
  removeError: (id) =>
    set((state) => ({
      errors: state.errors.filter((item) => item.id !== id),
      latestError: state.latestError?.id === id ? null : state.latestError,
    })),
}));
