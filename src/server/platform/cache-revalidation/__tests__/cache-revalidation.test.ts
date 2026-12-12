import { CACHE_TAGS } from "../cache-tags";
import { NextPageRevalidator } from "../next-page-revalidator";

const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({ revalidateTag: (...args: unknown[]) => revalidateTag(...args) }));

describe("cache tags (engineering instructions, Rule 13)", () => {
  it("names one tag per entity and one for the section list", () => {
    expect(CACHE_TAGS.article("a1")).toBe("article:a1");
    expect(CACHE_TAGS.section("s1")).toBe("section:s1");
    expect(CACHE_TAGS.tag("t1")).toBe("tag:t1");
    expect(CACHE_TAGS.sections).toBe("sections");
    expect(CACHE_TAGS.redirects).toBe("redirects");
    expect(CACHE_TAGS.tags).toBe("tags");
    expect(CACHE_TAGS.settings("identity")).toBe("settings:identity");
    expect(CACHE_TAGS.page("p1")).toBe("page:p1");
  });
});

describe("NextPageRevalidator", () => {
  beforeEach(() => revalidateTag.mockReset());

  it("revalidates every tag once, with the max profile", async () => {
    await new NextPageRevalidator().revalidate(["sections", "section:s1", "sections"]);

    expect(revalidateTag.mock.calls).toEqual([
      ["sections", "max"],
      ["section:s1", "max"],
    ]);
  });

  it("expires at once in immediate mode (spec 08 §2.4)", async () => {
    await new NextPageRevalidator("immediate").revalidate(["settings:identity"]);
    expect(revalidateTag.mock.calls).toEqual([["settings:identity", { expire: 0 }]]);
  });

  it("never fails the write that asked for it: a failing tag is logged and the rest still run", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    revalidateTag.mockImplementationOnce(() => {
      throw new Error("outside a request");
    });

    await expect(new NextPageRevalidator().revalidate(["a", "b"])).resolves.toBeUndefined();

    expect(revalidateTag).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
