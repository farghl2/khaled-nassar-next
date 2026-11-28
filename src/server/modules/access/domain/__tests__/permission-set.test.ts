import { withRequirements, withoutDependents, isClosedUnderRequirements } from "../permission-set";

describe("withRequirements", () => {
  it("adds what a permission needs, all the way down", () => {
    expect(withRequirements(["breaking"])).toEqual(new Set(["breaking", "publish", "editOwn", "draft"]));
  });

  it("keeps permissions that need nothing as they are", () => {
    expect(withRequirements(["analytics", "people"])).toEqual(new Set(["analytics", "people"]));
  });

  it("returns an empty set for no permissions", () => {
    expect(withRequirements([])).toEqual(new Set());
  });
});

describe("withoutDependents", () => {
  it("removes a permission and everything that needs it", () => {
    const before = ["draft", "editOwn", "editOthers", "publish", "breaking", "delete", "corrections", "media"] as const;
    expect(withoutDependents(before, ["editOwn"])).toEqual(new Set(["draft", "media"]));
  });

  it("leaves unrelated permissions alone", () => {
    expect(withoutDependents(["analytics", "export", "people"], ["people"])).toEqual(new Set(["analytics", "export"]));
  });
});

describe("isClosedUnderRequirements", () => {
  it("is true when every requirement is included", () => {
    expect(isClosedUnderRequirements(["publish", "editOwn", "draft"])).toBe(true);
  });

  it("is false when a requirement is missing", () => {
    expect(isClosedUnderRequirements(["publish"])).toBe(false);
  });
});

describe("permission rules: edge cases", () => {
  it("adds a shared requirement once when two permissions need it", () => {
    expect(withRequirements(["publish", "editOthers"])).toEqual(new Set(["publish", "editOthers", "editOwn", "draft"]));
  });

  it("changes nothing when removing a permission that isn't there", () => {
    expect(withoutDependents(["analytics"], ["people"])).toEqual(new Set(["analytics"]));
  });
});
