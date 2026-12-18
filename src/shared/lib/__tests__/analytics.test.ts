import { CONSENT_DEFAULT, clearStaffDevice, consentUpdate, gtagScriptUrl, isStaffDevice, markStaffDevice, pageViewEvent, sendReaderEvent, shouldLoadAnalytics, takePageAnalytics } from "../analytics";
import { articleContentId, countArticleView, kuwaitDateOf, languageSwitchEvent, parseReaderEvent, reachedMarks, readerEventAttribute, searchEventTerm } from "../reader-events";

/** Unit tests run in node: a window with a localStorage is enough here. */
function fakeWindow() {
  const items = new Map<string, string>();
  return { localStorage: { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), removeItem: (key: string) => void items.delete(key) } };
}

describe("analytics on the public site (T-GA-01, spec 08 §2.16, §8.3)", () => {
  beforeEach(() => vi.stubGlobal("window", fakeWindow()));
  afterEach(() => vi.unstubAllGlobals());

  it("loads GA only with a Measurement ID and not on a staff device", () => {
    expect(shouldLoadAnalytics("G-ABC123XYZ", false)).toBe(true);
    expect(shouldLoadAnalytics("G-ABC123XYZ", true)).toBe(false);
    expect(shouldLoadAnalytics(null, false)).toBe(false);
  });

  it("marks a staff device until sign-out", () => {
    expect(isStaffDevice()).toBe(false);
    markStaffDevice();
    expect(isStaffDevice()).toBe(true);
    clearStaffDevice();
    expect(isStaffDevice()).toBe(false);
  });

  it("starts with every consent denied and only ever grants analytics storage", () => {
    expect(Object.values(CONSENT_DEFAULT)).toEqual(["denied", "denied", "denied", "denied"]);
    expect(consentUpdate("granted")).toEqual({ analytics_storage: "granted" });
    expect(consentUpdate("denied")).toEqual({ analytics_storage: "denied" });
  });

  it("builds the page view with the parameters the page rendered", () => {
    const rendered = { getAttribute: () => JSON.stringify({ content_id: "a_1842", content_type: "analysis" }) };
    vi.stubGlobal("document", { querySelector: (selector: string) => (selector === "[data-page-analytics]" ? rendered : null) });
    expect(pageViewEvent({ location: "https://example.com/ar/articles/x", title: "X", language: "ar", page: takePageAnalytics() })).toEqual({
      page_location: "https://example.com/ar/articles/x",
      page_title: "X",
      site_language: "ar",
      content_id: "a_1842",
      content_type: "analysis",
    });
    vi.stubGlobal("document", { querySelector: () => null });
    expect(takePageAnalytics()).toEqual({});
    vi.stubGlobal("document", { querySelector: () => ({ getAttribute: () => "{broken" }) });
    expect(takePageAnalytics()).toEqual({});
  });

  it("escapes the id in the script URL", () => {
    expect(gtagScriptUrl("G-ABC123XYZ")).toBe("https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ");
  });
});

describe("reader events (T-GA-02, spec 06 §8.3)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends brief_item_click through gtag when the tag is on the page", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", { gtag });
    sendReaderEvent({ name: "brief_item_click", params: { brief_date: "2026-12-02", item_position: 2 } });
    expect(gtag).toHaveBeenCalledWith("event", "brief_item_click", { brief_date: "2026-12-02", item_position: 2 });
  });

  it("does nothing without the tag", () => {
    vi.stubGlobal("window", {});
    expect(() => sendReaderEvent({ name: "brief_item_click", params: { brief_date: "2026-12-02", item_position: 1 } })).not.toThrow();
  });
});

describe("spec 11 tracking helpers (T-GA-02, T-DATA-01)", () => {
  afterEach(() => vi.unstubAllGlobals());

  function browser(staff = false) {
    const session = new Map<string, string>();
    const fetch = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("window", {
      localStorage: { getItem: () => (staff ? "1" : null), setItem: () => undefined, removeItem: () => undefined },
      sessionStorage: { getItem: (key: string) => session.get(key) ?? null, setItem: (key: string, value: string) => void session.set(key, value) },
    });
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  it("counts an article view once per tab every 30 minutes", () => {
    const fetch = browser();
    expect(countArticleView("a1", "ar", 1_000)).toBe(true);
    expect(countArticleView("a1", "ar", 1_000 + 29 * 60_000)).toBe(false);
    expect(countArticleView("a1", "en", 2_000)).toBe(true);
    expect(countArticleView("a1", "ar", 1_000 + 31 * 60_000)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(fetch).toHaveBeenCalledWith("/api/public/views", expect.objectContaining({ method: "POST", keepalive: true, body: JSON.stringify({ articleId: "a1", language: "ar" }) }));
  });

  it("never counts on a staff device", () => {
    const fetch = browser(true);
    expect(countArticleView("a1", "ar")).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reaches scroll marks and shortens search terms", () => {
    expect(reachedMarks(0.2)).toEqual([]);
    expect(reachedMarks(0.5)).toEqual([25, 50]);
    expect(reachedMarks(1.2)).toEqual([25, 50, 75, 100]);
    expect(searchEventTerm("  Media   LAW  ")).toBe("media law");
    expect(searchEventTerm("x".repeat(80))).toHaveLength(60);
    expect(articleContentId("123")).toBe("a_123");
    expect(kuwaitDateOf("2026-12-18T21:30:00.000Z")).toBe("2026-12-19");
  });

  it("sends language_switch only when the tab's last page was in the other language", () => {
    expect(languageSwitchEvent(null, "en")).toBeNull();
    expect(languageSwitchEvent("en", "en")).toBeNull();
    expect(languageSwitchEvent("fr", "en")).toBeNull();
    expect(languageSwitchEvent("ar", "en")).toEqual({ name: "language_switch", params: { from: "ar", to: "en" } });
    expect(languageSwitchEvent("en", "ar", "false")).toEqual({ name: "language_switch", params: { from: "en", to: "ar", had_translation: false } });
    expect(languageSwitchEvent("en", "ar", "true")).toEqual({ name: "language_switch", params: { from: "en", to: "ar", had_translation: true } });
  });

  it("round-trips reader events through the markup attribute and ignores anything else", () => {
    const event = { name: "whatsapp_join_click", params: { placement: "brief" } } as const;
    expect(parseReaderEvent(readerEventAttribute(event))).toEqual(event);
    expect(parseReaderEvent(null)).toBeNull();
    expect(parseReaderEvent("{not json")).toBeNull();
    expect(parseReaderEvent(JSON.stringify({ name: "purchase", params: {} }))).toBeNull();
    expect(parseReaderEvent(JSON.stringify({ name: "share_click" }))).toBeNull();
  });
});
