import { CONSENT_DEFAULT, clearStaffDevice, consentUpdate, gtagScriptUrl, isStaffDevice, markStaffDevice, pageViewEvent, sendReaderEvent, setPageAnalytics, shouldLoadAnalytics, takePageAnalytics } from "../analytics";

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

  it("builds the page view with the page's parameters once", () => {
    setPageAnalytics({ content_id: "a_1842", content_type: "analysis" });
    expect(pageViewEvent({ location: "https://example.com/ar/articles/x", title: "X", language: "ar", page: takePageAnalytics() })).toEqual({
      page_location: "https://example.com/ar/articles/x",
      page_title: "X",
      site_language: "ar",
      content_id: "a_1842",
      content_type: "analysis",
    });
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
