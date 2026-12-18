/**
 * Known crawlers and tools by their User-Agent (spec 09 §2.0): their searches aren't recorded (A-STATS-11),
 * and the analytics spec reuses the same list for view counts. A missing User-Agent counts as a bot.
 */
const BOT_PATTERN =
  /bot\b|bot\/|crawler|spider|crawl|slurp|bingpreview|facebookexternalhit|facebookcatalog|embedly|quora link preview|whatsapp|telegrambot|discordbot|slackbot|linkedinbot|pinterest|vkshare|w3c_validator|lighthouse|pagespeed|headlesschrome|phantomjs|python-requests|python-urllib|aiohttp|httpx|curl\/|wget\/|go-http-client|okhttp|java\/|libwww|httpclient|axios\/|node-fetch|undici|postman|insomnia|gptbot|chatgpt-user|oai-searchbot|claudebot|claude-web|anthropic-ai|perplexity|ccbot|bytespider|amazonbot|applebot|yandex|baiduspider|duckduckbot|petalbot|semrush|ahrefs|mj12bot|dotbot|uptimerobot|pingdom|statuscake|datadog/i;

export function isKnownBot(userAgent: string | null | undefined): boolean {
  const agent = userAgent?.trim() ?? "";
  return agent === "" || BOT_PATTERN.test(agent);
}
