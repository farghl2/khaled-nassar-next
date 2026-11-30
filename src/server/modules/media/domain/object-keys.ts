/** Builds deterministic, URL-safe R2 object keys (spec 02 §3). */
export function safeFileName(raw: string): string {
  const withoutExt = raw.trim().replace(/\.[^.]+$/, "");
  const ascii = withoutExt
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!ascii) return "file";
  return ascii.slice(0, 80);
}

export function originalKey(id: string, fileName: string, ext: string): string {
  const cleanExt = ext.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  return `originals/${id}/${safeFileName(fileName)}.${cleanExt}`;
}

export function processedAudioKey(id: string): string {
  return `audio/${id}/audio.mp3`;
}

export function peaksKey(id: string): string {
  return `audio/${id}/peaks.json`;
}

export function documentPreviewKey(id: string): string {
  return `documents/${id}/first-page.webp`;
}
