import { describe, expect, it } from "vitest";
import { introVideoFrom, isAllowedVideoHost } from "../about-page";

describe("intro video links (spec 08 §3.1)", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"],
    ["https://m.youtube.com/watch?v=dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/shorts/dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"],
    ["https://vimeo.com/76979871", "vimeo", "76979871"],
    ["https://player.vimeo.com/video/76979871", "vimeo", "76979871"],
  ])("%s is a %s video", (link, provider, id) => {
    expect(isAllowedVideoHost(link)).toBe(true);
    expect(introVideoFrom(link)).toMatchObject({ provider, id });
  });

  it("embeds YouTube without cookies and Vimeo with do-not-track", () => {
    expect(introVideoFrom("https://youtu.be/dQw4w9WgXcQ")?.embedUrl).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(introVideoFrom("https://vimeo.com/76979871")?.embedUrl).toContain("dnt=1");
  });

  it.each(["https://example.com/watch?v=dQw4w9WgXcQ", "http://youtube.com/watch?v=dQw4w9WgXcQ", "javascript:alert(1)", "not a link", "https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ"])("refuses %s", (link) => {
    expect(isAllowedVideoHost(link)).toBe(false);
    expect(introVideoFrom(link)).toBeNull();
  });

  it("an allowed host without a video id has no embed", () => {
    expect(isAllowedVideoHost("https://www.youtube.com/@khaled")).toBe(true);
    expect(introVideoFrom("https://www.youtube.com/@khaled")).toBeNull();
  });
});
