import { afterEach, describe, expect, it, vi } from "vitest";
import { afterPageView } from "../reader-events-runtime";
import { readerEventAttribute } from "../reader-events";

/** Unit tests run in node: a document with marked elements and a session storage are enough. */
function stubPage(marked: string[]) {
  const items = new Map<string, string>();
  const listeners: ((event: { target: unknown }) => void)[] = [];
  vi.stubGlobal("window", { sessionStorage: { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) } });
  vi.stubGlobal("Element", class {});
  vi.stubGlobal("document", {
    querySelectorAll: () => marked.map((text) => ({ getAttribute: () => text })),
    addEventListener: (_: string, listener: (event: { target: unknown }) => void) => listeners.push(listener),
  });
  return listeners;
}

describe("the GA tag's spec 11 extras", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends events shown on the page, language_switch on a change of language, and listens for clicks once", () => {
    const listeners = stubPage([readerEventAttribute({ name: "site_search", params: { term: "كويت", results_count: 3 } }), "{broken"]);
    const gtag = vi.fn();
    afterPageView(gtag, "ar", {});
    expect(gtag).toHaveBeenCalledWith("event", "site_search", { term: "كويت", results_count: 3 });
    expect(gtag).toHaveBeenCalledTimes(1);
    afterPageView(gtag, "en", { has_translation: "true" });
    expect(gtag).toHaveBeenCalledWith("event", "language_switch", { from: "ar", to: "en", had_translation: true });
    expect(listeners).toHaveLength(1);
  });
});
