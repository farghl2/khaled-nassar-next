import { addSelected, addSpeciality, focusFromPoint, isBioLink, nudgeFocus, objectPosition } from "../lib/about";
import { paragraphsFrom } from "../components/about/bio-editor";

describe("About form helpers (spec 08 §8.1)", () => {
  it("adds a speciality once, trimmed, up to 12", () => {
    expect(addSpeciality(["السياسة"], "  الاقتصاد  ")).toEqual(["السياسة", "الاقتصاد"]);
    expect(addSpeciality(["Politics"], "politics")).toEqual(["Politics"]);
    expect(addSpeciality([], "   ")).toEqual([]);
    expect(addSpeciality(Array.from({ length: 12 }, (_, index) => `s${index}`), "more")).toHaveLength(12);
    expect(addSpeciality([], "x".repeat(60))[0]).toHaveLength(40);
  });

  it("turns a tap into a focus point and moves it with the arrow keys", () => {
    expect(focusFromPoint({ left: 100, top: 50, width: 200, height: 100 }, 150, 80)).toEqual({ x: 0.25, y: 0.3 });
    expect(focusFromPoint({ left: 0, top: 0, width: 100, height: 100 }, -10, 200)).toEqual({ x: 0, y: 1 });
    expect(nudgeFocus({ x: 0.5, y: 0.3 }, "ArrowRight")).toEqual({ x: 0.55, y: 0.3 });
    expect(nudgeFocus({ x: 0, y: 0 }, "ArrowUp")).toEqual({ x: 0, y: 0 });
    expect(nudgeFocus({ x: 0.5, y: 0.5 }, "Enter")).toBeNull();
    expect(objectPosition({ x: 0.4, y: 0.25 })).toBe("40% 25%");
  });

  it("selects an article once, up to 6", () => {
    expect(addSelected(["a"], "a")).toEqual(["a"]);
    expect(addSelected(["a", "b", "c", "d", "e", "f"], "g")).toHaveLength(6);
    expect(addSelected([], "a")).toEqual(["a"]);
  });

  it("allows https, mailto and site paths as bio links", () => {
    expect(isBioLink("https://example.com")).toBe(true);
    expect(isBioLink("mailto:k@example.com")).toBe(true);
    expect(isBioLink("/ar/files")).toBe(true);
    expect(isBioLink("//evil.test")).toBe(false);
    expect(isBioLink("javascript:alert(1)")).toBe(false);
    expect(isBioLink("http://example.com")).toBe(false);
  });

  it("keeps bio paragraphs with their bold and links, and drops empty ones", () => {
    const document = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "صحفي " }, { type: "text", text: "كويتي", marks: [{ type: "bold" }] }] },
        { type: "paragraph" },
        { type: "paragraph", content: [{ type: "text", text: "ملفاتي", marks: [{ type: "link", attrs: { href: "/ar/files" } }] }] },
      ],
    };
    expect(paragraphsFrom(document)).toEqual([
      { type: "paragraph", content: [{ text: "صحفي " }, { text: "كويتي", marks: ["bold"] }] },
      { type: "paragraph", content: [{ text: "ملفاتي", link: "/ar/files" }] },
    ]);
  });
});
