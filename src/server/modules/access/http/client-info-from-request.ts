import type { ClientInfo } from "../application/client-info";

/** Device details from the request. The country comes from the host (Vercel or Cloudflare); the IP is never stored. */
export function clientInfoFrom(request: Request): ClientInfo {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const country = request.headers.get("x-vercel-ip-country") ?? request.headers.get("cf-ipcountry");
  return {
    ipAddress: forwardedFor || request.headers.get("x-real-ip") || null,
    userAgent: request.headers.get("user-agent"),
    country: country && /^[A-Z]{2}$/.test(country) && country !== "XX" ? country : null,
  };
}
