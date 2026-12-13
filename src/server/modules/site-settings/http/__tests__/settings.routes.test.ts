import type { AboutSettings, HomeSettings, IdentitySettings, MenuSettings, SocialSettings } from "@/shared/contracts/site-settings.contract";
import { ABOUT_DEFAULTS, type AboutValue } from "../../domain/groups/about";
import type { HomeValue } from "../../domain/groups/home";
import type { MenuValue } from "../../domain/groups/menu";
import { SOCIAL_DEFAULTS, type SocialValue } from "../../domain/groups/social";
import { ListLeadStories } from "../../application/lead-stories.use-case";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import { IDENTITY_DEFAULTS, type IdentityValue } from "../../domain/groups/identity";
import { GetSiteStatus } from "../../application/site-status.use-case";
import { actorWith, owner, siteSettingsKit, socialOnly, writer } from "../../application/__tests__/site-settings-test-kit";
import { InMemorySettingsRepository } from "../../application/__tests__/fakes/in-memory-site-settings";
import {
  createGetSettingsGroupHandler,
  createGetSettingsHistoryEntryHandler,
  createGetSiteStatusHandler,
  createListLeadStoriesHandler,
  createListSettingsGroupsHandler,
  createListSettingsHistoryHandler,
  createRestoreSettingsChangeHandler,
  createSaveSettingsGroupHandler,
} from "../settings.routes";

const SITE = "http://localhost:3000";
const ACTORS = { owner, socialOnly, writer, navOnly: actorWith(["siteNav"], "u-nav"), aboutOnly: actorWith(["siteAbout"], "u-about") };
const MISSING = "01950000-0000-7000-8000-000000000099";

function routes() {
  const k = siteSettingsKit();
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor");
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[(name ?? "owner") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  return {
    k,
    list: createListSettingsGroupsHandler(() => k.listGroups, r),
    get: createGetSettingsGroupHandler(() => k.getGroup, r),
    save: createSaveSettingsGroupHandler(() => k.save, r),
    history: createListSettingsHistoryHandler(() => k.listHistory, r),
    entry: createGetSettingsHistoryEntryHandler(() => k.getEntry, r),
    restore: createRestoreSettingsChangeHandler(() => k.restore, r),
    status: createGetSiteStatusHandler(() => new GetSiteStatus({ indexable: false }, new InMemorySettingsRepository()), r),
    leadStories: createListLeadStoriesHandler(
      () => new ListLeadStories({ current: async () => [{ language: "ar", articleId: MISSING, title: "خبر مثبت", pinnedUntil: null }] }),
      r,
    ),
  };
}

const get = (path: string, actor = "owner") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const send = (method: string, path: string, body: unknown, actor = "owner") =>
  new Request(`${SITE}${path}`, { method, headers: { "x-test-actor": actor, Origin: SITE, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const key = (value: string) => ({ params: Promise.resolve({ key: value }) });
const entry = (id: string) => ({ params: Promise.resolve({ id }) });
const blue = { ...IDENTITY_DEFAULTS, brandColour: "#1F4E8C" };

describe("site settings routes (spec 08 §5)", () => {
  it("keeps each group's contract and domain value the same shape", () => {
    expectTypeOf<IdentitySettings>().toEqualTypeOf<IdentityValue>();
    expectTypeOf<MenuSettings>().toEqualTypeOf<MenuValue>();
    expectTypeOf<HomeSettings>().toEqualTypeOf<HomeValue>();
    expectTypeOf<SocialSettings>().toEqualTypeOf<SocialValue>();
    expectTypeOf<AboutSettings>().toEqualTypeOf<AboutValue>();
  });

  it("PUT /api/settings/about: 200 for siteAbout; 422 for a video off YouTube and Vimeo, a future year, a javascript: link in the bio; 403 without siteAbout", async () => {
    const r = routes();
    const save = (value: unknown, actor = "aboutOnly", version = 0) => r.save(send("PUT", "/api/settings/about", { value, version }, actor), key("about"));
    const bio = (link: string) => ({ ar: [{ type: "paragraph", content: [{ text: "سيرتي", link }] }], en: [] });
    expect((await save({ ...ABOUT_DEFAULTS, longBio: bio("https://example.com/") })).status).toBe(200);
    expect((await (await save({ ...ABOUT_DEFAULTS, introVideoUrl: "https://example.com/v.mp4" }, "aboutOnly", 1)).json()).error.code).toBe("VALIDATION_FAILED");
    expect((await (await save({ ...ABOUT_DEFAULTS, introVideoUrl: "https://www.youtube.com/@khaled" }, "aboutOnly", 1)).json()).error.code).toBe("VIDEO_HOST_NOT_ALLOWED");
    const future = { role: { ar: "محرر", en: "Editor" }, organisation: { ar: "أ", en: "A" }, fromYear: 2020, toYear: 2099 };
    expect((await (await save({ ...ABOUT_DEFAULTS, experience: [future] }, "aboutOnly", 1)).json()).error.code).toBe("INVALID_YEARS");
    expect((await (await save({ ...ABOUT_DEFAULTS, longBio: bio("javascript:alert(1)") }, "aboutOnly", 1)).json()).error.code).toBe("VALIDATION_FAILED");
    expect((await save(ABOUT_DEFAULTS, "socialOnly", 1)).status).toBe(403);
  });

  it("PUT /api/settings/menu saves a reordered menu; 422 INVALID_MENU for a repeated item, VALIDATION_FAILED for an http link, SETTINGS_REFERENCE_INVALID for a missing section", async () => {
    const r = routes();
    const items = (await (await r.get(get("/api/settings/menu", "navOnly"), key("menu"))).json()).data.value.items as MenuValue["items"];
    const reordered = [...items].reverse();
    const saved = await r.save(send("PUT", "/api/settings/menu", { value: { items: reordered }, version: 0 }, "navOnly"), key("menu"));
    expect(saved.status).toBe(200);
    expect((await saved.json()).data.value.items[0].id).toBe(reordered[0]?.id);
    const repeated = await r.save(send("PUT", "/api/settings/menu", { value: { items: [...reordered, { ...reordered[0], id: "again" }] }, version: 1 }, "navOnly"), key("menu"));
    expect((await repeated.json()).error.code).toBe("INVALID_MENU");
    const httpLink = { id: "l1", kind: "link", url: "http://example.com", label: { ar: "رابط", en: "" }, visible: true };
    expect((await (await r.save(send("PUT", "/api/settings/menu", { value: { items: [...reordered, httpLink] }, version: 1 }, "navOnly"), key("menu"))).json()).error.code).toBe("VALIDATION_FAILED");
    const section = { id: "s1", kind: "section", sectionId: MISSING, label: { ar: "", en: "" }, visible: true };
    const missing = await r.save(send("PUT", "/api/settings/menu", { value: { items: [...reordered, section] }, version: 1 }, "navOnly"), key("menu"));
    expect(missing.status).toBe(422);
    expect((await missing.json()).error.code).toBe("SETTINGS_REFERENCE_INVALID");
    r.k.targets.sections.add(MISSING);
    expect((await r.save(send("PUT", "/api/settings/menu", { value: { items: [...reordered, section] }, version: 1 }, "navOnly"), key("menu"))).status).toBe(200);
  });

  it("PUT /api/settings/home needs every block once (422 INVALID_HOME_LAYOUT)", async () => {
    const r = routes();
    const blocks = (await (await r.get(get("/api/settings/home"), key("home"))).json()).data.value.blocks as HomeValue["blocks"];
    expect((await r.save(send("PUT", "/api/settings/home", { value: { blocks: blocks.map((block) => ({ ...block, visible: block.key !== "most_read" })) }, version: 0 }), key("home"))).status).toBe(200);
    const short = await r.save(send("PUT", "/api/settings/home", { value: { blocks: blocks.slice(1) }, version: 1 }), key("home"));
    expect((await short.json()).error.code).toBe("INVALID_HOME_LAYOUT");
    expect((await r.save(send("PUT", "/api/settings/home", { value: { blocks }, version: 1 }, "socialOnly"), key("home"))).status).toBe(403);
  });

  it("PUT /api/settings/social turns handles into links and checks the WhatsApp template", async () => {
    const r = routes();
    const value = { ...SOCIAL_DEFAULTS, accounts: { ...SOCIAL_DEFAULTS.accounts, x: { url: "@khaled", visible: true } } };
    const saved = await r.save(send("PUT", "/api/settings/social", { value, version: 0 }, "socialOnly"), key("social"));
    expect(saved.status).toBe(200);
    expect((await saved.json()).data.value.accounts.x.url).toBe("https://x.com/khaled");
    const noLink = await r.save(send("PUT", "/api/settings/social", { value: { ...value, whatsappTemplate: "{title}" }, version: 1 }, "socialOnly"), key("social"));
    expect((await noLink.json()).error.code).toBe("TEMPLATE_PLACEHOLDER_INVALID");
    const badChannel = await r.save(send("PUT", "/api/settings/social", { value: { ...value, whatsappChannel: { ar: "http://wa.me/x", en: "" } }, version: 1 }, "socialOnly"), key("social"));
    expect((await badChannel.json()).error.code).toBe("VALIDATION_FAILED");
  });

  it("GET /api/settings/lead-stories for siteNav only", async () => {
    const r = routes();
    expect((await (await r.leadStories(get("/api/settings/lead-stories", "navOnly"), undefined)).json()).data).toEqual([{ language: "ar", articleId: MISSING, title: "خبر مثبت", pinnedUntil: null }]);
    expect((await r.leadStories(get("/api/settings/lead-stories", "socialOnly"), undefined)).status).toBe(403);
    expect((await r.leadStories(get("/api/settings/lead-stories", "nobody"), undefined)).status).toBe(401);
  });

  it("GET /api/settings lists the actor's groups; 401 without a session", async () => {
    const r = routes();
    const keys = (response: Response) => response.json().then((body: { data: { key: string }[] }) => body.data.map((group) => group.key));
    expect(await keys(await r.list(get("/api/settings"), undefined))).toEqual(["identity", "menu", "home", "social", "seo", "about", "ai_crawlers", "integrations", "brief"]);
    expect(await keys(await r.list(get("/api/settings", "socialOnly"), undefined))).toEqual(["social"]);
    expect(await keys(await r.list(get("/api/settings", "writer"), undefined))).toEqual([]);
    expect((await r.list(get("/api/settings", "nobody"), undefined)).status).toBe(401);
  });

  it("GET /api/settings/{key}: default at version 0; 404 unknown; 403 without the group's permission", async () => {
    const r = routes();
    const response = await r.get(get("/api/settings/identity"), key("identity"));
    expect(response.status).toBe(200);
    expect((await response.json()).data).toMatchObject({ key: "identity", version: 0, value: IDENTITY_DEFAULTS });
    expect((await r.get(get("/api/settings/ads"), key("ads"))).status).toBe(404);
    expect((await r.get(get("/api/settings/identity", "socialOnly"), key("identity"))).status).toBe(403);
  });

  it("PUT /api/settings/{key} saves, lowercases the colour and answers 422 for a bad shape or a low contrast", async () => {
    const r = routes();
    const saved = await r.save(send("PUT", "/api/settings/identity", { value: blue, version: 0 }), key("identity"));
    expect(saved.status).toBe(200);
    expect((await saved.json()).data).toMatchObject({ version: 1, value: { brandColour: "#1f4e8c" } });

    const shape = await r.save(send("PUT", "/api/settings/identity", { value: { ...blue, brandColour: "blue" }, version: 1 }), key("identity"));
    expect(shape.status).toBe(422);
    expect((await shape.json()).error).toMatchObject({ code: "VALIDATION_FAILED", fieldErrors: { brandColour: expect.any(Array) } });

    const contrast = await r.save(send("PUT", "/api/settings/identity", { value: { ...blue, brandColour: "#4fbfa8" }, version: 1 }), key("identity"));
    expect(contrast.status).toBe(422);
    expect((await contrast.json()).error).toMatchObject({ code: "BRAND_COLOUR_LOW_CONTRAST", fieldErrors: { brandColour: ["low_contrast"] } });
  });

  it("PUT answers 409 SETTINGS_CHANGED for a stale version", async () => {
    const r = routes();
    await r.save(send("PUT", "/api/settings/identity", { value: blue, version: 0 }), key("identity"));
    const stale = await r.save(send("PUT", "/api/settings/identity", { value: IDENTITY_DEFAULTS, version: 0 }), key("identity"));
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ error: { code: "SETTINGS_CHANGED", message: expect.stringContaining("Reload") } });
  });

  it("PUT refuses an actor with only siteNav (403), a missing Origin (403) and no session (401)", async () => {
    const r = routes();
    expect((await r.save(send("PUT", "/api/settings/identity", { value: blue, version: 0 }, "navOnly"), key("identity"))).status).toBe(403);
    const noOrigin = new Request(`${SITE}/api/settings/identity`, { method: "PUT", headers: { "x-test-actor": "owner" }, body: JSON.stringify({ value: blue, version: 0 }) });
    expect((await r.save(noOrigin, key("identity"))).status).toBe(403);
    expect((await r.save(send("PUT", "/api/settings/identity", { value: blue, version: 0 }, "nobody"), key("identity"))).status).toBe(401);
    expect(r.k.settings.saves).toBe(0);
  });

  it("history: list with meta, entry detail, restore; 404 and 422 for bad ids or queries", async () => {
    const r = routes();
    await r.save(send("PUT", "/api/settings/identity", { value: blue, version: 0 }), key("identity"));
    const list = await (await r.history(get("/api/settings/history?pageSize=10"), undefined)).json();
    expect(list.meta).toEqual({ page: 1, pageSize: 10, total: 1 });
    const id = list.data[0].id as string;
    expect((await r.history(get("/api/settings/history?page=0"), undefined)).status).toBe(422);

    expect((await (await r.entry(get(`/api/settings/history/${id}`), entry(id))).json()).data).toMatchObject({ before: { brandColour: "#0e6b5c" }, after: { brandColour: "#1f4e8c" } });
    expect((await r.entry(get(`/api/settings/history/${MISSING}`), entry(MISSING))).status).toBe(404);
    expect((await r.entry(get("/api/settings/history/nope"), entry("nope"))).status).toBe(422);
    expect((await r.entry(get(`/api/settings/history/${id}`, "socialOnly"), entry(id))).status).toBe(403);

    const restored = await r.restore(send("POST", `/api/settings/history/${id}/restore`, {}), entry(id));
    expect(restored.status).toBe(200);
    expect(await restored.json()).toMatchObject({ data: { value: { brandColour: "#0e6b5c" } }, meta: { alreadyLikeThis: false } });
    expect((await r.restore(send("POST", `/api/settings/history/${MISSING}/restore`, {}), entry(MISSING))).status).toBe(404);
  });

  it("GET /api/site-status for any signed-in staff member", async () => {
    const r = routes();
    expect((await (await r.status(get("/api/site-status", "writer"), undefined)).json()).data).toEqual({ hiddenFromSearch: true, reason: "not_production", googleConnection: "not_connected" });
    expect((await r.status(get("/api/site-status", "nobody"), undefined)).status).toBe(401);
  });
});
