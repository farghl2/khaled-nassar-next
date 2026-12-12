/**
 * Public (browser-safe) settings. Server-only settings live in src/server/platform/config.
 *
 * Checked with `new URL` rather than zod: the image loader reads this module on every public page, and
 * zod would add about 30 KB of JavaScript to each of them (spec 08, Lighthouse budget).
 */
function urlSetting(name: string, value: string | undefined, fallback: string): string {
  const url = value === undefined || value === "" ? fallback : value;
  try {
    new URL(url);
  } catch {
    throw new Error(`${name} must be a full URL, got "${url}"`);
  }
  return url;
}

/** Reads the public settings; exported for its test. */
export function readPublicEnv(source: Record<string, string | undefined>) {
  return {
    NEXT_PUBLIC_SITE_URL: urlSetting("NEXT_PUBLIC_SITE_URL", source.NEXT_PUBLIC_SITE_URL, "http://localhost:3000"),
    NEXT_PUBLIC_MEDIA_URL: urlSetting("NEXT_PUBLIC_MEDIA_URL", source.NEXT_PUBLIC_MEDIA_URL, "http://localhost:9100/media-public"),
  };
}

// Each variable is named in full so Next.js inlines it into the browser bundle.
export const publicEnv = readPublicEnv({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_MEDIA_URL: process.env.NEXT_PUBLIC_MEDIA_URL,
});
