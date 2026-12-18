// A stand-in for Google's token, GA4 and Search Console APIs for the E2E suite (spec 08 F-J15). The app
// reaches it through GOOGLE_API_BASE_URL; tests change its answers with POST /__control. Never used in production.
import { createServer } from "node:http";

const port = Number(process.env.GOOGLE_MOCK_PORT ?? 4599);
const ALL_DIMENSIONS = ["content_id", "content_type", "section", "story_file", "site_language", "publish_date", "has_translation", "percent", "channel", "placement", "brief_date", "item_position", "from", "to"];
const initial = () => ({ ga4: "ok", searchConsole: "ok", permissionLevel: "siteOwner", dimensions: [...ALL_DIMENSIONS], sitemaps: [] });
let state = initial();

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
      return state.ga4 === "ok" ? send(200, { rows: [] }) : send(state.ga4 === "not_found" ? 404 : 403, state.ga4 === "not_found" ? notFound : denied);
    }
    if (url.pathname.startsWith("/analyticsadmin/")) {
      if (state.ga4 !== "ok") return send(403, denied);
      return send(200, { customDimensions: state.dimensions.map((name) => ({ parameterName: name, scope: "EVENT" })) });
    }
    if (url.pathname.startsWith("/searchconsole/")) {
      if (state.searchConsole !== "ok") return send(state.searchConsole === "not_found" ? 404 : 403, state.searchConsole === "not_found" ? notFound : denied);
      if (request.method === "PUT") {
        state.sitemaps.push(decodeURIComponent(url.pathname.split("/sitemaps/")[1] ?? ""));
        return send(204, {});
      }
      return send(200, { siteUrl: "sc-domain:example.com", permissionLevel: state.permissionLevel });
    }
    return send(404, notFound);
  });
}).listen(port, "127.0.0.1");
