import { menuLabel } from "../menu-label";

describe("menuLabel", () => {
  const words = { files: "الملفات" };

  it("uses the frame's word for a built-in item", () => {
    expect(menuLabel({ kind: "link", key: "files", href: "/ar/files", label: null }, words)).toBe("الملفات");
  });

  it("prefers a saved label", () => {
    expect(menuLabel({ kind: "link", key: "files", href: "/ar/files", label: "القضايا" }, words)).toBe("القضايا");
  });
});
