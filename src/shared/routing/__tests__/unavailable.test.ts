import { homeWithNotePath } from "../unavailable";

describe("homeWithNotePath", () => {
  it("sends to the home of the language asked for, naming the language the content is in", () => {
    expect(homeWithNotePath("en", "ar")).toBe("/en?unavailable=ar");
    expect(homeWithNotePath("ar", "en")).toBe("/ar?unavailable=en");
  });
});
