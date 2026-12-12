import { describe, expect, it } from "vitest";
import { readPublicEnv } from "../env";

describe("readPublicEnv", () => {
  it("uses the local defaults when nothing is set", () => {
    expect(readPublicEnv({})).toEqual({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000", NEXT_PUBLIC_MEDIA_URL: "http://localhost:9100/media-public" });
  });

  it("keeps the configured URLs", () => {
    expect(readPublicEnv({ NEXT_PUBLIC_SITE_URL: "https://example.com", NEXT_PUBLIC_MEDIA_URL: "https://media.example.com" }).NEXT_PUBLIC_MEDIA_URL).toBe("https://media.example.com");
  });

  it("refuses a value that isn't a URL, naming the variable", () => {
    expect(() => readPublicEnv({ NEXT_PUBLIC_SITE_URL: "example.com" })).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });
});
