import { yearRange } from "../lib/years";

describe("yearRange", () => {
  it("writes a range, a current role and a single year", () => {
    expect(yearRange(2015, 2020, "Present")).toBe("2015 – 2020");
    expect(yearRange(2018, null, "للحين")).toBe("2018 – للحين");
    expect(yearRange(2019, 2019, "Present")).toBe("2019");
  });
});
