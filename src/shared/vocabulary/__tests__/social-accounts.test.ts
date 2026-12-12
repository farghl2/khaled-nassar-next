import { isHttpsUrl, socialUrl, xHandleFromUrl } from "../social-accounts";

describe("socialUrl (spec 08 §3.1: a typed handle becomes the link)", () => {
  it("turns a handle, with or without @, into the network's profile link", () => {
    expect(socialUrl("x", "@khaled")).toBe("https://x.com/khaled");
    expect(socialUrl("instagram", "khaled.nassar")).toBe("https://www.instagram.com/khaled.nassar");
    expect(socialUrl("youtube", "@kn")).toBe("https://www.youtube.com/@kn");
    expect(socialUrl("snapchat", "kn")).toBe("https://www.snapchat.com/add/kn");
  });

  it("keeps links, as https", () => {
    expect(socialUrl("facebook", "http://facebook.com/kn")).toBe("https://facebook.com/kn");
    expect(socialUrl("linkedin", " https://www.linkedin.com/in/kn ")).toBe("https://www.linkedin.com/in/kn");
  });

  it("keeps empty as no account and refuses anything else", () => {
    expect(socialUrl("x", "  ")).toBe("");
    expect(socialUrl("x", "not a handle")).toBeNull();
    expect(socialUrl("x", "ftp://x.com/k")).toBeNull();
  });
});

describe("xHandleFromUrl", () => {
  it("reads the handle for twitter:site", () => {
    expect(xHandleFromUrl("https://x.com/khaled")).toBe("@khaled");
    expect(xHandleFromUrl("https://twitter.com/khaled/")).toBe("@khaled");
    expect(xHandleFromUrl("https://example.com/khaled")).toBeNull();
    expect(xHandleFromUrl("")).toBeNull();
  });
});

describe("isHttpsUrl", () => {
  it("accepts https links with a host only", () => {
    expect(isHttpsUrl("https://whatsapp.com/channel/abc")).toBe(true);
    expect(isHttpsUrl("http://whatsapp.com/channel/abc")).toBe(false);
    expect(isHttpsUrl("https://localhost")).toBe(false);
  });
});
