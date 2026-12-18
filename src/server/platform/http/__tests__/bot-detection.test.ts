import { describe, expect, it } from "vitest";
import { isKnownBot } from "../bot-detection";

describe("isKnownBot (spec 09 §2.0)", () => {
  it("knows search engines, AI crawlers, previews and tools", () => {
    for (const agent of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)",
      "facebookexternalhit/1.1",
      "WhatsApp/2.23.20.0",
      "curl/8.4.0",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36",
    ]) {
      expect(isKnownBot(agent), agent).toBe(true);
    }
  });

  it("treats a missing User-Agent as a bot", () => {
    expect(isKnownBot(null)).toBe(true);
    expect(isKnownBot("  ")).toBe(true);
  });

  it("lets real phone and desktop browsers through", () => {
    expect(isKnownBot("Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(isKnownBot("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36")).toBe(false);
  });
});
