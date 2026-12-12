import { FetchIndexNowSubmitter } from "../fetch-index-now-submitter";

describe("FetchIndexNowSubmitter", () => {
  it("posts the key, its location and the URLs, and reports the answer", async () => {
    const calls: { url: string; body: unknown }[] = [];
    const post = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response(null, { status: 202 });
    }) as unknown as typeof fetch;
    expect(await new FetchIndexNowSubmitter("https://example.com", post).submit("k1", ["https://example.com/ar"])).toBe("ok");
    expect(calls[0]).toEqual({ url: "https://api.indexnow.org/indexnow", body: { host: "example.com", key: "k1", keyLocation: "https://example.com/indexnow-key.txt", urlList: ["https://example.com/ar"] } });
  });

  it("maps 403 to no permission, other errors and network failures to failed", async () => {
    const answer = (status: number) => (async () => new Response(null, { status })) as unknown as typeof fetch;
    expect(await new FetchIndexNowSubmitter("https://example.com", answer(403)).submit("k", ["u"])).toBe("no_permission");
    expect(await new FetchIndexNowSubmitter("https://example.com", answer(500)).submit("k", ["u"])).toBe("failed");
    const broken = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(await new FetchIndexNowSubmitter("https://example.com", broken).submit("k", ["u"])).toBe("failed");
  });

  it("sends nothing for no URLs", async () => {
    const post = (async () => {
      throw new Error("should not be called");
    }) as unknown as typeof fetch;
    expect(await new FetchIndexNowSubmitter("https://example.com", post).submit("k", [])).toBe("ok");
  });
});
