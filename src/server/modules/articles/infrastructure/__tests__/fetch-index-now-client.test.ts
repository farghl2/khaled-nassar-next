import { describe, expect, it, vi } from "vitest";
import { FetchIndexNowClient } from "../fetch-index-now-client";

describe("FetchIndexNowClient (T-AI-05)", () => {
  it("posts every URL once with the key and its location; skips an empty list; never throws", async () => {
    const post = vi.fn(async () => new Response(null, { status: 200 }));
    const client = new FetchIndexNowClient("key12345", "https://example.com", post as unknown as typeof fetch);
    await client.submit([]);
    expect(post).not.toHaveBeenCalled();
    await client.submit(["https://example.com/ar/articles/x"]);
    expect(post).toHaveBeenCalledWith("https://api.indexnow.org/indexnow", expect.objectContaining({ method: "POST" }));
    expect(JSON.parse(String((post.mock.calls[0] as unknown[])[1] && ((post.mock.calls[0] as unknown[])[1] as RequestInit).body))).toEqual({
      host: "example.com",
      key: "key12345",
      keyLocation: "https://example.com/indexnow-key.txt",
      urlList: ["https://example.com/ar/articles/x"],
    });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await new FetchIndexNowClient("key12345", "https://example.com", (async () => new Response(null, { status: 403 })) as unknown as typeof fetch).submit(["u"]);
    await new FetchIndexNowClient("key12345", "https://example.com", (async () => { throw new Error("offline"); }) as unknown as typeof fetch).submit(["u"]);
  });
});
