import type { HomePin, Language } from "./home-pin";

/** `home_pin`: at most one row per language (spec 06 §4.3). Rows are kept after they end; reads decide. */
export interface HomePinRepository {
  /** The language's pin, ended or not; null when there is none. */
  current(language: Language): Promise<HomePin | null>;
  /** Replaces the language's pin (insert or update). */
  set(pin: HomePin): Promise<void>;
  /** Deletes the language's pin; returns the removed pin, or null when there was none. */
  remove(language: Language): Promise<HomePin | null>;
}
