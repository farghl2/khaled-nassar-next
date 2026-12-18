import { FetchCrawlerIpRanges, parsePrefixList } from "../fetch-crawler-ip-ranges";

describe("crawler address lists (spec 11 §2.4)", () => {
  it("reads IPv4 and IPv6 prefixes and ignores anything else", () => {
    expect(parsePrefixList({ creationTime: "x", prefixes: [{ ipv4Prefix: "20.42.10.176/28" }, { ipv6Prefix: "2a02:cf40::/32" }, { other: 1 }, null, { ipv4Prefix: "nonsense" }] })).toEqual(["20.42.10.176/28", "2a02:cf40::/32"]);
    expect(parsePrefixList(null)).toEqual([]);
    expect(parsePrefixList({ prefixes: "no" })).toEqual([]);
  });

  it("fetches the official list and fails on an error answer", async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify({ prefixes: [{ ipv4Prefix: "157.55.39.0/24" }] })));
    expect(await new FetchCrawlerIpRanges(ok as unknown as typeof fetch).fetch("bingbot")).toEqual(["157.55.39.0/24"]);
    expect(ok).toHaveBeenCalledWith("https://www.bing.com/toolbox/bingbot.json", expect.objectContaining({ headers: { accept: "application/json" } }));
    const failing = vi.fn(async () => new Response("no", { status: 503 }));
    await expect(new FetchCrawlerIpRanges(failing as unknown as typeof fetch).fetch("applebot")).rejects.toThrow("applebot answered 503");
  });
});
