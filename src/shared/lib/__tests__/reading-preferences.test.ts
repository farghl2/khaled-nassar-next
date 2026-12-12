import { nextTextSizeStep, parseTextSizeStep, readingPreferencesScript, serverTheme } from "../reading-preferences";
import { parseConsent } from "../consent";

/** Runs the pre-paint script against a fake page and returns what it set on <html>. */
function runScript(defaultTheme: "light" | "dark" | "system", stored: Record<string, string>, options: { prefersDark?: boolean; storageBlocked?: boolean } = {}) {
  const attributes: Record<string, string> = {};
  const html = { setAttribute: (name: string, value: string) => (attributes[name] = value), style: { fontSize: "" } };
  const localStorage = {
    getItem: (key: string) => {
      if (options.storageBlocked) throw new Error("blocked");
      return stored[key] ?? null;
    },
  };
  const matchMedia = () => ({ matches: options.prefersDark ?? false });
  new Function("document", "localStorage", "matchMedia", readingPreferencesScript(defaultTheme))({ documentElement: html }, localStorage, matchMedia);
  return { theme: attributes["data-theme"], fontSize: html.style.fontSize, consent: attributes["data-consent"] };
}

describe("readingPreferencesScript", () => {
  it("uses the site's default theme when nothing is saved", () => {
    expect(runScript("light", {})).toEqual({ theme: "light", fontSize: "", consent: undefined });
    expect(runScript("dark", {}).theme).toBe("dark");
  });

  it("follows the device for the system default", () => {
    expect(runScript("system", {}, { prefersDark: true }).theme).toBe("dark");
    expect(runScript("system", {}, { prefersDark: false }).theme).toBe("light");
  });

  it("prefers the reader's saved theme and text size", () => {
    expect(runScript("light", { "kn-theme": "dark", "kn-text-size": "3" })).toMatchObject({ theme: "dark", fontSize: "125%" });
  });

  it("ignores invalid saved values", () => {
    expect(runScript("light", { "kn-theme": "purple", "kn-text-size": "9", "kn-consent": "maybe" })).toEqual({ theme: "light", fontSize: "", consent: undefined });
  });

  it("marks a saved consent choice on <html>, so the consent bar is hidden before paint", () => {
    expect(runScript("light", { "kn-consent": "granted" }).consent).toBe("granted");
    expect(runScript("light", { "kn-consent": "denied" }).consent).toBe("denied");
  });

  it("still sets a theme when storage is blocked", () => {
    expect(runScript("dark", {}, { storageBlocked: true }).theme).toBe("dark");
    expect(runScript("system", {}, { storageBlocked: true }).theme).toBe("light");
  });
});

describe("text size steps", () => {
  it("moves one step and stops at the ends", () => {
    expect(nextTextSizeStep(1, 1)).toBe(2);
    expect(nextTextSizeStep(3, 1)).toBe(3);
    expect(nextTextSizeStep(0, -1)).toBe(0);
  });

  it("reads a stored step or falls back to normal", () => {
    expect(parseTextSizeStep("2")).toBe(2);
    expect(parseTextSizeStep(null)).toBe(1);
    expect(parseTextSizeStep("x")).toBe(1);
    expect(parseTextSizeStep("4")).toBe(1);
  });
});

describe("serverTheme", () => {
  it("renders dark only for a dark default; system starts light until the script runs", () => {
    expect(serverTheme("dark")).toBe("dark");
    expect(serverTheme("system")).toBe("light");
  });
});

describe("parseConsent", () => {
  it("accepts only a saved choice", () => {
    expect(parseConsent("granted")).toBe("granted");
    expect(parseConsent("denied")).toBe("denied");
    expect(parseConsent(null)).toBeNull();
    expect(parseConsent("yes")).toBeNull();
  });
});
