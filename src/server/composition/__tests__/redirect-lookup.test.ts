import { createRedirectLookup, isRedirectCandidate } from "../redirect-lookup-cache";

describe("redirect lookup for proxy.ts (T-SEO-01: old URLs answer 301)", () => {
  it("checks every path under a language, slug pages and hand-added old links (spec 08 §3.5)", () => {
    expect(isRedirectCandidate("/ar/sections/economy")).toBe(true);
    expect(isRedirectCandidate("/en/tags/kuwait/")).toBe(true);
    expect(isRedirectCandidate("/en/articles/a-b-c")).toBe(true);
    expect(isRedirectCandidate("/ar/files/media-law")).toBe(true);
    expect(isRedirectCandidate("/ar/old-campaign")).toBe(true);
    expect(isRedirectCandidate("/ar")).toBe(false);
    expect(isRedirectCandidate("/ar/")).toBe(false);
    expect(isRedirectCandidate("/fr/sections/economy")).toBe(false);
    expect(isRedirectCandidate("/dashboard/sections/x")).toBe(false);
    expect(isRedirectCandidate(`/ar/${"a".repeat(600)}`)).toBe(false);
  });

  it("asks the database once per path within the time limit, misses included", async () => {
    let now = 0;
    const find = vi.fn(async ({ path }: { path: string }) => (path === "/ar/tags/old" ? { toPath: "/ar/tags/new" } : null));
    const lookup = createRedirectLookup(find, { ttlMs: 60_000, maxEntries: 100, now: () => now });

    expect(await lookup("/ar/tags/old")).toBe("/ar/tags/new");
    expect(await lookup("/ar/tags/old")).toBe("/ar/tags/new");
    expect(await lookup("/ar/tags/live")).toBeNull();
    expect(await lookup("/ar/tags/live")).toBeNull();
    expect(find).toHaveBeenCalledTimes(2);

    now = 60_001;
    await lookup("/ar/tags/old");
    expect(find).toHaveBeenCalledTimes(3);
  });

  it("drops the oldest entry when full, and treats a failed lookup as no redirect", async () => {
    const find = vi.fn(async () => null);
    const lookup = createRedirectLookup(find, { ttlMs: 60_000, maxEntries: 1, now: () => 0 });
    await lookup("/ar/tags/a1");
    await lookup("/ar/tags/b1");
    await lookup("/ar/tags/a1");
    expect(find).toHaveBeenCalledTimes(3);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const failing = createRedirectLookup(async () => Promise.reject(new Error("db down")), { ttlMs: 1, maxEntries: 1, now: () => 0 });
    expect(await failing("/ar/tags/a1")).toBeNull();
    warn.mockRestore();
  });
});
