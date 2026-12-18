// A stand-in for Google's token, GA4 and Search Console APIs for the E2E suite (spec 08 F-J15). The app
// reaches it through GOOGLE_API_BASE_URL; tests change its answers with POST /__control. Never used in production.
import { createServer } from "node:http";

const port = Number(process.env.GOOGLE_MOCK_PORT ?? 4599);
const ALL_DIMENSIONS = ["content_id", "content_type", "section", "story_file", "site_language", "publish_date", "has_translation", "percent", "channel", "placement", "brief_date", "item_position", "from", "to"];
const initial = () => ({ ga4: "ok", searchConsole: "ok", permissionLevel: "siteOwner", dimensions: [...ALL_DIMENSIONS], sitemaps: [] });
let state = initial();

/**
 * Spec 11: report answers. Every requested report gets three rows whose dimension values follow the
 * dimension's name (recent dates, a WhatsApp source…) and whose metrics are fixed numbers, so the
 * dashboard has something to draw. `state.reports` = "empty" answers with no rows.
 */
const kuwaitDay = (daysAgo) => new Date(Date.now() + 3 * 3_600_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
function dimensionValue(name, index) {
  if (name === "date") return kuwaitDay(index + 1).replaceAll("-", "");
  if (name === "dateHour") return `${kuwaitDay(1).replaceAll("-", "")}${String(8 + index).padStart(2, "0")}`;
  if (name === "isoYearIsoWeek") return `2026${String(49 + index).padStart(2, "0")}`;
  if (name === "yearMonth") return ["202612", "202611", "202610"][index];
  if (name === "eventName") return ["share_click", "whatsapp_join_click", "scroll_depth"][index];
  if (name === "pagePath" || name === "landingPage") return ["/ar", "/en", "/ar/brief"][index];
  if (name === "unifiedScreenName") return ["الرئيسية", "Home", "الموجز"][index];
  if (name === "dayOfWeek") return String(index);
  if (name === "hour") return String(8 + index).padStart(2, "0");
  if (name === "minutesAgo") return String(index).padStart(2, "0");
  if (name === "sessionSource" || name === "firstUserSource") return ["wa.me", "google", "chatgpt.com"][index];
  if (name === "sessionMedium") return ["social", "organic", "referral"][index];
  if (name === "sessionDefaultChannelGroup") return ["Organic Social", "Organic Search", "Referral"][index];
  if (name === "newVsReturning") return ["new", "returning", "returning"][index];
  if (name === "country") return ["Kuwait", "Saudi Arabia", "United States"][index];
  if (name === "deviceCategory") return ["mobile", "desktop", "tablet"][index];
  if (name.endsWith("site_language")) return ["ar", "en", "ar"][index];
  if (name.endsWith("content_id")) return `a_e2e-${index}`;
  return `${name.replace("customEvent:", "")}-${index}`;
}
function reportAnswer(request) {
  if (state.reports === "empty") return { rows: [] };
  const dimensions = (request.dimensions ?? []).map((dimension) => dimension.name);
  const metrics = (request.metrics ?? []).map((metric) => metric.name);
  return {
    rows: [0, 1, 2].map((index) => ({
      dimensionValues: dimensions.map((name) => ({ value: dimensionValue(name, index) })),
      metricValues: metrics.map((_, metric) => ({ value: String((3 - index) * 100 + metric * 7) })),
    })),
  };
}
const searchAnswer = () => (state.reports === "empty" ? { rows: [] } : { rows: [{ keys: ["الكويت"], clicks: 40, impressions: 900, ctr: 0.044, position: 3.2 }, { keys: ["https://example.com/ar/articles/e2e"], clicks: 2, impressions: 800, ctr: 0.0025, position: 6.1 }] });

const denied = { error: { code: 403, status: "PERMISSION_DENIED", message: "User does not have sufficient permissions for this property." } };
const notFound = { error: { code: 404, status: "NOT_FOUND", message: "Requested entity was not found." } };

createServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => (body += chunk));
  request.on("end", () => {
    const send = (status, json) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(json));
    };
    const url = new URL(request.url ?? "/", `http://localhost:${port}`);
    if (url.pathname === "/health") return send(200, { ok: true });
    if (url.pathname === "/__control") {
      if (request.method === "POST") state = { ...initial(), ...JSON.parse(body || "{}") };
      return send(200, state);
    }
    if (url.pathname === "/token") return send(200, { access_token: "e2e-token", expires_in: 3600, token_type: "Bearer" });
    if (request.headers.authorization !== "Bearer e2e-token") return send(401, { error: { status: "UNAUTHENTICATED" } });
    if (url.pathname.startsWith("/analyticsdata/")) {
      if (state.ga4 !== "ok") return send(state.ga4 === "not_found" ? 404 : 403, state.ga4 === "not_found" ? notFound : denied);
      const payload = JSON.parse(body || "{}");
      if (url.pathname.endsWith(":batchRunReports")) return send(200, { reports: (payload.requests ?? []).map(reportAnswer) });
      if (url.pathname.endsWith(":runRealtimeReport") || url.pathname.endsWith(":runReport")) return send(200, payload.dimensions || payload.metrics ? reportAnswer(payload) : { rows: [] });
      return send(200, { rows: [] });
    }
    if (url.pathname.startsWith("/analyticsadmin/")) {
      if (state.ga4 !== "ok") return send(403, denied);
      return send(200, { customDimensions: state.dimensions.map((name) => ({ parameterName: name, scope: "EVENT" })) });
    }
    if (url.pathname.startsWith("/searchconsole/")) {
      if (state.searchConsole !== "ok") return send(state.searchConsole === "not_found" ? 404 : 403, state.searchConsole === "not_found" ? notFound : denied);
      if (url.pathname.endsWith("/searchAnalytics/query")) return send(200, searchAnswer());
      if (request.method === "PUT") {
        state.sitemaps.push(decodeURIComponent(url.pathname.split("/sitemaps/")[1] ?? ""));
        return send(204, {});
      }
      return send(200, { siteUrl: "sc-domain:example.com", permissionLevel: state.permissionLevel });
    }
    return send(404, notFound);
  });
}).listen(port, "127.0.0.1");
