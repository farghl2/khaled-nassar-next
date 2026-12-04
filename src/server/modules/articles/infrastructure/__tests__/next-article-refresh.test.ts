import { beforeEach, describe, expect, it, vi } from "vitest";
import { revalidateTag } from "next/cache";
import { NextArticleRefresh } from "../next-article-refresh";

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

describe("NextArticleRefresh (spec 03 §7)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("expires each tag at once ({ expire: 0 })", async () => {
    expect(await new NextArticleRefresh(async () => undefined).refresh(["article:a", "article:a", "home:ar"])).toEqual({ ok: true });
    expect(revalidateTag).toHaveBeenCalledTimes(2);
    expect(revalidateTag).toHaveBeenCalledWith("article:a", { expire: 0 });
  });

  it("retries 3 times with 1, 2 and 4 seconds, then reports failure without throwing", async () => {
    vi.mocked(revalidateTag).mockImplementation(() => {
      throw new Error("no cache");
    });
    const waits: number[] = [];
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await new NextArticleRefresh(async (ms) => void waits.push(ms)).refresh(["article:a"])).toEqual({ ok: false });
    expect(waits).toEqual([1000, 2000, 4000]);
  });
});
