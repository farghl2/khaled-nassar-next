/** YouTube links become an embed URL; X and Instagram show a link card (their embeds need third-party scripts). */
export function youtubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\.|^m\./, "");
    const id = host === "youtu.be" ? parsed.pathname.slice(1) : host === "youtube.com" ? parsed.searchParams.get("v") : null;
    return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  } catch {
    return null;
  }
}
