import { describe, expect, it } from "vitest";
import { countLinks, looksLikeSpam } from "../spam-signals";

const words = "عندي معلومة عن الموضوع اللي كتبت عنه أمس وأحب أشاركك فيها بالتفصيل";

describe("spam signals (spec 09 §3.6 check 10)", () => {
  it("counts web addresses", () => {
    expect(countLinks("see https://a.example and www.b.example, not c.example")).toBe(2);
  });

  it("lets 3 links through and flags the 4th", () => {
    // Enough text that the "mostly links" rule doesn't apply: this checks the count alone.
    const three = `${words} ${words} https://a.example/1 https://a.example/2 https://a.example/3`;
    expect(looksLikeSpam(three, "ar")).toBe(false);
    expect(looksLikeSpam(`${three} https://a.example/4`, "ar")).toBe(true);
  });

  it("flags a message that is mostly links", () => {
    expect(looksLikeSpam("hi https://very-long-domain.example/some/long/path/to/a/page", "en")).toBe(true);
  });

  it("flags Latin-only text with links on the Arabic page, but not on the English page", () => {
    const latin = "Cheap followers and likes for your account today, best price https://a.example https://b.example";
    expect(looksLikeSpam(latin, "ar")).toBe(true);
    expect(looksLikeSpam(latin, "en")).toBe(false);
  });

  it("never flags plain text", () => {
    expect(looksLikeSpam(words, "ar")).toBe(false);
  });
});
