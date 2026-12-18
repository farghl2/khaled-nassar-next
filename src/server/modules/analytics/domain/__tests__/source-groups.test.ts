import { describe, expect, it } from "vitest";
import { assistantOf, groupOf } from "../source-groups";

const AI = ["chatgpt.com", "perplexity.ai", "claude.ai", "gemini.google.com", "copilot.microsoft.com"];

describe("groupOf (spec 11 §2.5)", () => {
  it.each([
    [{ source: "(direct)", medium: "(none)" }, "direct"],
    [{ source: "(direct)", medium: "(not set)" }, "direct"],
    [{ source: "whatsapp", medium: "social", campaign: "brief" }, "whatsapp"],
    [{ source: "wa.me", medium: "referral" }, "whatsapp"],
    [{ source: "l.wl.co", medium: "referral" }, "whatsapp"],
    [{ source: "web.whatsapp.com", medium: "referral" }, "whatsapp"],
    [{ source: "newsletter", medium: "whatsapp" }, "whatsapp"],
    [{ source: "abc", medium: "social", campaign: "whatsapp_channel" }, "whatsapp"],
    [{ source: "snapchat.com", medium: "referral" }, "snapchat"],
    [{ source: "snapchat", medium: "social" }, "snapchat"],
    [{ source: "l.instagram.com", medium: "referral" }, "instagram"],
    [{ source: "instagram", medium: "social" }, "instagram"],
    [{ source: "t.co", medium: "referral" }, "x"],
    [{ source: "x.com", medium: "referral" }, "x"],
    [{ source: "twitter.com", medium: "referral" }, "x"],
    [{ source: "mobile.twitter.com", medium: "referral" }, "x"],
    [{ source: "google", medium: "organic" }, "google_search"],
    [{ source: "google.com.kw", medium: "referral" }, "google_search"],
    [{ source: "google", medium: "cpc" }, "other"],
    [{ source: "news.google.com", medium: "referral" }, "google_news"],
    [{ source: "discover", medium: "organic" }, "google_news"],
    [{ source: "chatgpt.com", medium: "referral" }, "ai_assistants"],
    [{ source: "https://www.perplexity.ai/", medium: "referral" }, "ai_assistants"],
    [{ source: "gemini.google.com", medium: "referral" }, "ai_assistants"],
    [{ source: "copilot.microsoft.com", medium: "referral" }, "ai_assistants"],
    [{ source: "claude.ai", medium: "referral" }, "ai_assistants"],
    [{ source: "openai", medium: "referral" }, "ai_assistants"],
    [{ source: "bing", medium: "organic" }, "other"],
    [{ source: "facebook.com", medium: "referral" }, "other"],
    [{ source: "alqabas.com", medium: "referral" }, "other"],
  ] as const)("%o → %s", (source, group) => {
    expect(groupOf(source, AI)).toBe(group);
  });

  it("follows edits to the AI assistant list", () => {
    expect(groupOf({ source: "you.com", medium: "referral" }, AI)).toBe("other");
    expect(groupOf({ source: "you.com", medium: "referral" }, [...AI, "you.com"])).toBe("ai_assistants");
  });
});

describe("assistantOf (A-STATS-16)", () => {
  it("names the assistant, or other_ai", () => {
    expect(["chatgpt.com", "perplexity.ai", "gemini.google.com", "copilot.microsoft.com", "claude.ai", "you.com"].map(assistantOf)).toEqual(["chatgpt", "perplexity", "gemini", "copilot", "claude", "other_ai"]);
  });
});
