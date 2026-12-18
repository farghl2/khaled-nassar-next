import type { AiAssistant, SourceGroup } from "@/shared/vocabulary/analytics";

/** A GA4 session's source, medium and campaign (spec 11 §2.5). */
export type TrafficSource = { source: string; medium: string; campaign?: string };

const AI_NAMES: readonly [AiAssistant, RegExp][] = [
  ["chatgpt", /chatgpt|openai/],
  ["perplexity", /perplexity/],
  ["gemini", /gemini|bard\.google/],
  ["copilot", /copilot/],
  ["claude", /claude|anthropic/],
];

const bareDomain = (value: string) => value.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");

/** A source from an AI assistant: a site on the settings list (AI assistant sites) or a known assistant name. */
function isAiSource(source: string, aiReferrers: readonly string[]): boolean {
  if (aiReferrers.some((domain) => {
    const site = bareDomain(domain);
    return site !== "" && (source === site || source.endsWith(`.${site}`));
  })) return true;
  return AI_NAMES.some(([, pattern]) => pattern.test(source));
}

/**
 * The dashboard's source group of a session (A-STATS-03), computed here, not in GA4, so editing the AI
 * assistant list in Settings changes old reports too. AI comes first: gemini.google.com isn't Google search.
 */
export function groupOf({ source, medium, campaign = "" }: TrafficSource, aiReferrers: readonly string[]): SourceGroup {
  const s = bareDomain(source.trim());
  const m = medium.trim().toLowerCase();
  const c = campaign.trim().toLowerCase();
  if (s === "(direct)" && (m === "(none)" || m === "(not set)" || m === "")) return "direct";
  if (isAiSource(s, aiReferrers)) return "ai_assistants";
  if (/whatsapp|^wa\.me$|^l\.wl\.co$/.test(s) || m === "whatsapp" || /whatsapp/.test(c)) return "whatsapp";
  if (/snapchat/.test(s)) return "snapchat";
  if (/instagram/.test(s)) return "instagram";
  if (/^(t\.co|x\.com|twitter\.com|twitter|x)$/.test(s) || s.endsWith(".twitter.com")) return "x";
  if (/news\.google|googlenews|^discover$/.test(s)) return "google_news";
  if (/^google(\.[a-z.]+)?$/.test(s) && (m === "organic" || m === "referral")) return "google_search";
  return "other";
}

/** Which assistant a source is (A-STATS-16); a listed site with no known name is "other_ai". */
export function assistantOf(source: string): AiAssistant {
  const s = bareDomain(source);
  return AI_NAMES.find(([, pattern]) => pattern.test(s))?.[0] ?? "other_ai";
}
