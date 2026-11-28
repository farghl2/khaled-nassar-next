import { UuidV7Generator } from "../uuid-v7-generator";

describe("UuidV7Generator", () => {
  const ids = new UuidV7Generator();

  it("makes version 7 UUIDs", () => {
    expect(ids.newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("makes ids that sort by creation time", () => {
    const made = Array.from({ length: 50 }, () => ids.newId());
    expect([...made].sort()).toEqual(made);
  });
});
