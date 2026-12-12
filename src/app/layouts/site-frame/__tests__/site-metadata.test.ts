import { siteMetadata, type SiteSeoDefaults } from "../site-metadata";

const defaults: SiteSeoDefaults = {
  language: "ar",
  siteName: "الموقع",
  titleTemplate: "%s · الموقع",
  homeTitle: "الرئيسية",
  defaultDescription: "وصف",
  shareImage: { url: "https://media.test/share.webp", width: 1200, height: 630 },
  xHandle: "@kn",
  verification: { google: "g-code", bing: "b-code" },
  indexable: true,
};

describe("siteMetadata (spec 08 §8.3)", () => {
  it("sets the template, the share image, X and the verification tags", () => {
    const metadata = siteMetadata(defaults);
    expect(metadata.title).toEqual({ default: "الرئيسية", template: "%s · الموقع" });
    expect(metadata.openGraph).toMatchObject({ siteName: "الموقع", locale: "ar_KW", images: [defaults.shareImage] });
    expect(metadata.twitter).toMatchObject({ site: "@kn", images: ["https://media.test/share.webp"] });
    expect(metadata.verification).toEqual({ google: "g-code", other: { "msvalidate.01": "b-code" } });
    expect(metadata.robots).toBeUndefined();
  });

  it("is noindex, nofollow when the site mustn't be indexed, and leaves out what isn't set", () => {
    const metadata = siteMetadata({ ...defaults, indexable: false, shareImage: null, xHandle: null, verification: { google: null, bing: null } });
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.verification).toEqual({});
    expect(metadata.twitter).toEqual({ card: "summary_large_image" });
  });
});
