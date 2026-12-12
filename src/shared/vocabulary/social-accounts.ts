/**
 * The social accounts the site links to (spec 08 §3.1, `social` group), shared so the form turns a typed
 * handle into the same link the server stores.
 */
export const SOCIAL_NETWORKS = ["x", "instagram", "snapchat", "youtube", "tiktok", "linkedin", "facebook"] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

/** Where a bare handle goes on each network. */
const PROFILE_URL: Record<SocialNetwork, (handle: string) => string> = {
  x: (handle) => `https://x.com/${handle}`,
  instagram: (handle) => `https://www.instagram.com/${handle}`,
  snapchat: (handle) => `https://www.snapchat.com/add/${handle}`,
  youtube: (handle) => `https://www.youtube.com/@${handle}`,
  tiktok: (handle) => `https://www.tiktok.com/@${handle}`,
  linkedin: (handle) => `https://www.linkedin.com/in/${handle}`,
  facebook: (handle) => `https://www.facebook.com/${handle}`,
};

const HANDLE = /^@?([A-Za-z0-9._-]{1,60})$/;

/**
 * The account link for what the journalist typed: "" stays "" (no account), a handle ("@khaled" or
 * "khaled") becomes the network's profile link, an `http(s)://` link is kept as `https://`. Anything
 * else is null: not a usable account.
 */
export function socialUrl(network: SocialNetwork, input: string): string | null {
  const text = input.trim();
  if (text === "") return "";
  const handle = HANDLE.exec(text);
  if (handle?.[1]) return PROFILE_URL[network](handle[1]);
  if (!/^https?:\/\//i.test(text)) return null;
  try {
    const url = new URL(text);
    url.protocol = "https:";
    return url.host.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

/** The `@handle` for `twitter:site` from the X account link, or null. */
export function xHandleFromUrl(url: string): string | null {
  const match = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,15})\/?$/i.exec(url.trim());
  return match?.[1] ? `@${match[1]}` : null;
}

/** An https link (WhatsApp channel, custom menu link). */
export function isHttpsUrl(text: string): boolean {
  try {
    const url = new URL(text);
    return url.protocol === "https:" && url.host.includes(".");
  } catch {
    return false;
  }
}
