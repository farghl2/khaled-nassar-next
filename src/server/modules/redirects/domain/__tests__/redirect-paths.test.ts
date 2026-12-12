import { slugPath, slugPaths } from "../redirect-paths";

describe("redirect paths", () => {
  it("builds the public path of a slug in one language", () => {
    expect(slugPath("tags", "ar", "kuwait")).toBe("/ar/tags/kuwait");
    expect(slugPath("sections", "en", "economy")).toBe("/en/sections/economy");
    expect(slugPath("pages", "ar", "privacy")).toBe("/ar/privacy");
    expect(slugPath("articles", "en", "a-b")).toBe("/en/articles/a-b");
  });

  it("builds the path in both languages, Arabic first", () => {
    expect(slugPaths("files", "media-law")).toEqual(["/ar/files/media-law", "/en/files/media-law"]);
  });
});
