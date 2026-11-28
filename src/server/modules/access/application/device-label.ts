/** A short, readable name for a device from its user agent, for the devices list (A-AUTH-01). */
export function describeDevice(userAgent: string | null): string | null {
  if (!userAgent) return null;
  return `${browserOf(userAgent)} on ${systemOf(userAgent)}`;
}

function browserOf(ua: string): string {
  if (/Edg\//.test(ua)) return "Edge";
  if (/SamsungBrowser\//.test(ua)) return "Samsung Internet";
  if (/(Chrome|CriOS)\//.test(ua)) return "Chrome";
  if (/(Firefox|FxiOS)\//.test(ua)) return "Firefox";
  if (/Safari\//.test(ua) && /Version\//.test(ua)) return "Safari";
  return "Unknown browser";
}

function systemOf(ua: string): string {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Windows/.test(ua)) return "Windows";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Linux/.test(ua)) return "Linux";
  return "unknown device";
}
