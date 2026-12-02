import { InvalidSlugError } from "../taxonomy-errors";
import { parseSlug } from "../slug";

describe("parseSlug", () => {
  it("returns a valid slug unchanged", () => {
    expect(parseSlug("local-politics")).toBe("local-politics");
  });

  it("throws InvalidSlug with the slug field for anything else", () => {
    expect(() => parseSlug("Local Politics")).toThrow(InvalidSlugError);
    expect(() => parseSlug("سياسة")).toThrow(expect.objectContaining({ code: "INVALID_SLUG", fieldErrors: { slug: ["invalid"] } }));
  });
});
