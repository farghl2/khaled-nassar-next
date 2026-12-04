import { ArticleContentInvalidError, VideoUrlNotAllowedError } from "./article-errors";

/**
 * The article body (spec 03 §2.1, §3.5): our own block list, never the editor's format and never HTML.
 * Text inside blocks is a list of inline runs, so bold, italic and links survive without markup.
 * The shape is checked by the zod contract at the edge; this file checks the business rules.
 */
export type Mark = "bold" | "italic";
export type InlineRun = { text: string; marks?: Mark[]; link?: string };
export type RichText = InlineRun[];

export type BodyBlock =
  | { type: "paragraph"; content: RichText }
  | { type: "heading"; level: 2 | 3; content: RichText }
  | { type: "list"; ordered: boolean; items: RichText[] }
  | { type: "quote"; content: RichText; cite?: string }
  | { type: "why_it_matters"; content: RichText }
  | { type: "my_take"; content: RichText }
  | { type: "image"; mediaId: string; caption?: string }
  | { type: "gallery"; mediaIds: string[]; caption?: string }
  | { type: "video"; url: string; caption?: string }
  | { type: "pull_quote"; text: string; by?: string }
  | { type: "table"; caption?: string; head: string[]; rows: string[][] };

export type BodyBlockType = BodyBlock["type"];

export const BODY_BLOCK_TYPES: readonly BodyBlockType[] = [
  "paragraph",
  "heading",
  "list",
  "quote",
  "why_it_matters",
  "my_take",
  "image",
  "gallery",
  "video",
  "pull_quote",
  "table",
];

/** Long-read blocks (spec 07). Refused until that spec opens them. */
export const RESERVED_BLOCK_TYPES = ["chapter", "chart", "document"] as const;

export const MAX_BLOCKS = 400;
const GALLERY_MIN = 2;
const GALLERY_MAX = 20;
const TABLE_MAX_COLUMNS = 20;
const TABLE_MAX_ROWS = 200;
const VIDEO_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "x.com", "twitter.com", "www.instagram.com", "instagram.com"];
const LINK_PROTOCOLS = ["https:", "http:", "mailto:"];

export function richTextToPlain(text: RichText): string {
  return text.map((run) => run.text).join("");
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

export function isAllowedVideoUrl(value: string): boolean {
  const url = parseUrl(value);
  return url !== null && url.protocol === "https:" && VIDEO_HOSTS.includes(url.hostname.toLowerCase());
}

function checkRuns(text: RichText, field: string): void {
  for (const run of text) {
    if (run.link === undefined) continue;
    const url = parseUrl(run.link);
    if (!url || !LINK_PROTOCOLS.includes(url.protocol)) {
      throw new ArticleContentInvalidError(field, "link_not_allowed", "Links must start with https://, http:// or mailto:");
    }
  }
}

/** Throws on the first block that breaks a rule. Field ids point the editor at that block. */
export function validateBody(blocks: readonly BodyBlock[]): void {
  if (blocks.length > MAX_BLOCKS) throw new ArticleContentInvalidError("body", "too_many_blocks");
  blocks.forEach((block, index) => {
    const field = `body.${index}`;
    const type: string = block.type;
    if ((RESERVED_BLOCK_TYPES as readonly string[]).includes(type) || !(BODY_BLOCK_TYPES as readonly string[]).includes(type)) {
      throw new ArticleContentInvalidError(field, "block_not_allowed");
    }
    switch (block.type) {
      case "paragraph":
      case "heading":
      case "quote":
      case "why_it_matters":
      case "my_take":
        checkRuns(block.content, field);
        break;
      case "list":
        if (block.items.length === 0) throw new ArticleContentInvalidError(field, "empty");
        block.items.forEach((item) => checkRuns(item, field));
        break;
      case "gallery":
        if (block.mediaIds.length < GALLERY_MIN || block.mediaIds.length > GALLERY_MAX) {
          throw new ArticleContentInvalidError(field, "gallery_size");
        }
        break;
      case "video":
        // An empty link is a block still being written; the page skips it.
        if (block.url !== "" && !isAllowedVideoUrl(block.url)) throw new VideoUrlNotAllowedError(`${field}.url`);
        break;
      case "table": {
        const columns = block.head.length;
        if (columns < 1 || columns > TABLE_MAX_COLUMNS || block.rows.length < 1 || block.rows.length > TABLE_MAX_ROWS) {
          throw new ArticleContentInvalidError(field, "table_size");
        }
        break;
      }
      default:
        break;
    }
  });
}

/** Every media id the body uses, in order, without repeats (for RecordMediaUsage and AssertMediaUsable). */
export function mediaIdsInBody(blocks: readonly BodyBlock[]): string[] {
  const ids: string[] = [];
  for (const block of blocks) {
    if (block.type === "image") ids.push(block.mediaId);
    if (block.type === "gallery") ids.push(...block.mediaIds);
  }
  return [...new Set(ids)];
}

/** Plain text of the body, block by block, for word counts and readiness checks. */
export function blockTexts(blocks: readonly BodyBlock[]): string[] {
  return blocks.flatMap((block): string[] => {
    switch (block.type) {
      case "paragraph":
      case "heading":
      case "why_it_matters":
      case "my_take":
        return [richTextToPlain(block.content)];
      case "quote":
        return [richTextToPlain(block.content)];
      case "list":
        return block.items.map(richTextToPlain);
      case "pull_quote":
        return [block.text];
      case "table":
        return [block.caption ?? "", ...block.head, ...block.rows.flat()];
      case "image":
      case "gallery":
      case "video":
        return block.caption ? [block.caption] : [];
    }
  });
}
