import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { homeGroup } from "../../domain/groups/home";
import { IDENTITY_DEFAULTS } from "../../domain/groups/identity";
import { menuGroup } from "../../domain/groups/menu";
import { BrandColourLowContrastError, RestoreInvalidError, SettingsChangedError, SettingsGroupNotFoundError, SettingsHistoryEntryNotFoundError, SettingsReferenceInvalidError } from "../../domain/site-settings-errors";
import { GetSiteStatus } from "../site-status.use-case";
import { GetSiteIdentity } from "../public.use-cases";
import { actorWith, owner, siteSettingsKit, socialOnly, writer } from "./site-settings-test-kit";
import { InMemorySettingsRepository } from "./fakes/in-memory-site-settings";

const LOGO = "01950000-0000-7000-8000-0000000000b1";
const blue = { ...IDENTITY_DEFAULTS, brandColour: "#1f4e8c" };

describe("GetSettingsGroup", () => {
  it("gives the code default at version 0 before the first save", async () => {
    const k = siteSettingsKit();
    expect(await k.getGroup.execute(owner, "identity")).toMatchObject({ key: "identity", value: IDENTITY_DEFAULTS, version: 0, updatedAt: null, updatedBy: null });
  });

  it("refuses an unknown group and a missing permission", async () => {
    const k = siteSettingsKit();
    await expect(k.getGroup.execute(owner, "ads")).rejects.toBeInstanceOf(SettingsGroupNotFoundError);
    await expect(k.getGroup.execute(socialOnly, "identity")).rejects.toBeInstanceOf(PermissionDeniedError);
  });
});

describe("SaveSettingsGroup (spec 08 §4)", () => {
  it("writes the value, the next version, one history entry and one audit entry, and refreshes the group's tags only", async () => {
    const k = siteSettingsKit();
    const view = await k.save.execute(owner, { key: "identity", value: blue, version: 0 });

    expect(view).toMatchObject({ version: 1, value: blue, updatedBy: { id: "u-owner", name: "Name of u-owner" } });
    expect(k.changes.entries).toHaveLength(1);
    expect(k.changes.entries[0]).toMatchObject({ settingKey: "identity", changedPaths: ["brandColour"], version: 1, before: IDENTITY_DEFAULTS, after: blue, restoredFromId: null });
    expect(k.audit.entries).toEqual([expect.objectContaining({ action: "settings_updated", details: { key: "identity", changedPaths: ["brandColour"] } })]);
    expect(k.revalidator.tags).toEqual(["settings:identity"]);
  });

  it("refuses a stale version and writes nothing", async () => {
    const k = siteSettingsKit();
    await k.save.execute(owner, { key: "identity", value: blue, version: 0 });
    await expect(k.save.execute(owner, { key: "identity", value: IDENTITY_DEFAULTS, version: 0 })).rejects.toBeInstanceOf(SettingsChangedError);
    expect(k.changes.entries).toHaveLength(1);
    expect(k.settings.rows.get("identity")?.version).toBe(1);
  });

  it("does nothing for a save with no change: no version, no history, no refresh", async () => {
    const k = siteSettingsKit();
    const view = await k.save.execute(owner, { key: "identity", value: IDENTITY_DEFAULTS, version: 0 });
    expect(view.version).toBe(0);
    expect(k.settings.saves).toBe(0);
    expect(k.changes.entries).toEqual([]);
    expect(k.audit.entries).toEqual([]);
    expect(k.revalidator.tags).toEqual([]);
  });

  it("refuses a brand colour under 4.5:1", async () => {
    const k = siteSettingsKit();
    await expect(k.save.execute(owner, { key: "identity", value: { ...IDENTITY_DEFAULTS, brandColour: "#4fbfa8" }, version: 0 })).rejects.toBeInstanceOf(BrandColourLowContrastError);
    expect(k.settings.saves).toBe(0);
  });

  it("checks a new logo, records its usage and returns its warnings and preview", async () => {
    const k = siteSettingsKit();
    await expect(k.save.execute(owner, { key: "identity", value: { ...IDENTITY_DEFAULTS, logoMediaId: LOGO }, version: 0 })).rejects.toBeInstanceOf(SettingsReferenceInvalidError);

    k.media.ready(LOGO, ["LOGO_SMALL"]);
    const view = await k.save.execute(owner, { key: "identity", value: { ...IDENTITY_DEFAULTS, logoMediaId: LOGO }, version: 0 });
    expect(view.warnings).toEqual(["LOGO_SMALL"]);
    expect(view.media[LOGO]).toMatchObject({ url: `https://media.test/${LOGO}.webp` });
    expect(k.media.usage).toEqual([{ ownerId: "00000000-0000-4000-8000-5e7700000001", role: "logo", mediaIds: [LOGO] }]);

    await k.save.execute(owner, { key: "identity", value: IDENTITY_DEFAULTS, version: 1 });
    expect(k.media.usage.at(-1)).toMatchObject({ role: "logo", mediaIds: [] });
  });

  it("needs the group's own permission", async () => {
    const k = siteSettingsKit();
    await expect(k.save.execute(actorWith(["siteNav"]), { key: "identity", value: blue, version: 0 })).rejects.toBeInstanceOf(PermissionDeniedError);
  });
});

describe("ListSettingsGroups", () => {
  it("lists only the groups the actor may edit, with summaries; none for an actor without Site permissions", async () => {
    const k = siteSettingsKit();
    await k.save.execute(owner, { key: "identity", value: blue, version: 0 });
    const groups = await k.listGroups.execute(owner);
    expect(groups.map((group) => group.key)).toEqual(["identity", "menu", "home", "social", "seo", "about", "ai_crawlers", "integrations", "brief"]);
    expect(groups[0]).toEqual({ key: "identity", summary: expect.objectContaining({ brandColour: "#1f4e8c" }), updatedAt: "2026-12-12T10:00:00.000Z", updatedBy: { id: "u-owner", name: "Name of u-owner" } });
    expect(groups[1]).toEqual({ key: "menu", summary: { linksShown: 6, linksTotal: 8 }, updatedAt: null, updatedBy: null });
    expect(await k.listGroups.execute(writer)).toEqual([]);
    expect((await k.listGroups.execute(socialOnly)).map((group) => group.key)).toEqual(["social"]);
  });
});

describe("history and restore (spec 08 §2.2, §3.2)", () => {
  async function twoChanges() {
    const k = siteSettingsKit();
    await k.save.execute(owner, { key: "identity", value: blue, version: 0 });
    k.clock.advance(60_000);
    await k.save.execute(owner, { key: "identity", value: { ...blue, defaultTheme: "dark" }, version: 1 });
    return k;
  }

  it("lists newest first, labels in the reader's language, only for groups they may edit", async () => {
    const k = await twoChanges();
    const page = await k.listHistory.execute(owner, { page: 1, pageSize: 30 });
    expect(page.meta).toEqual({ page: 1, pageSize: 30, total: 2 });
    expect(page.items.map((item) => item.label)).toEqual(["المظهر الافتراضي", "لون العلامة"]);
    const english = await k.listHistory.execute(actorWith(["siteIdentity"], "u-en", "en"), { page: 1, pageSize: 30 });
    expect(english.items[1]?.label).toBe("Brand colour");
    expect((await k.listHistory.execute(socialOnly, { page: 1, pageSize: 30 })).items).toEqual([]);
    expect((await k.listHistory.execute(owner, { key: "about", page: 1, pageSize: 30 })).items).toEqual([]);
  });

  it("shows only the changed fields of an entry", async () => {
    const k = await twoChanges();
    const first = k.changes.entries[0]!;
    expect(await k.getEntry.execute(owner, first.id)).toMatchObject({ before: { brandColour: "#0e6b5c" }, after: { brandColour: "#1f4e8c" } });
    await expect(k.getEntry.execute(socialOnly, first.id)).rejects.toBeInstanceOf(PermissionDeniedError);
    await expect(k.getEntry.execute(owner, "missing")).rejects.toBeInstanceOf(SettingsHistoryEntryNotFoundError);
  });

  it("restores only the entry's fields, keeps later changes, and records restoredFromId", async () => {
    const k = await twoChanges();
    const colourChange = k.changes.entries[0]!;
    const view = await k.restore.execute(owner, colourChange.id);

    expect(view).toMatchObject({ alreadyLikeThis: false, version: 3, value: { brandColour: "#0e6b5c", defaultTheme: "dark" } });
    expect(k.changes.entries.at(-1)).toMatchObject({ restoredFromId: colourChange.id, changedPaths: ["brandColour"] });
    expect(k.audit.actions().at(-1)).toBe("settings_restored");
  });

  it("does nothing when the fields already hold those values", async () => {
    const k = await twoChanges();
    await k.restore.execute(owner, k.changes.entries[0]!.id);
    const again = await k.restore.execute(owner, k.changes.entries[0]!.id);
    expect(again.alreadyLikeThis).toBe(true);
    expect(k.changes.entries).toHaveLength(3);
  });

  it("refuses a restore that fails today's rules (the old logo is gone) and changes nothing", async () => {
    const k = siteSettingsKit();
    k.media.ready(LOGO);
    await k.save.execute(owner, { key: "identity", value: { ...IDENTITY_DEFAULTS, logoMediaId: LOGO }, version: 0 });
    await k.save.execute(owner, { key: "identity", value: IDENTITY_DEFAULTS, version: 1 });
    k.media.checks.delete(LOGO);

    // Undoing "logo removed" would bring the deleted logo back.
    await expect(k.restore.execute(owner, k.changes.entries[1]!.id)).rejects.toBeInstanceOf(RestoreInvalidError);
    expect(k.settings.rows.get("identity")?.version).toBe(2);
  });

  it("needs the entry's group permission to restore", async () => {
    const k = await twoChanges();
    await expect(k.restore.execute(socialOnly, k.changes.entries[0]!.id)).rejects.toBeInstanceOf(PermissionDeniedError);
  });
});

describe("GetSiteStatus and GetSiteIdentity", () => {
  it("reports a non-production copy as hidden from search", async () => {
    expect(await new GetSiteStatus({ indexable: false }, new InMemorySettingsRepository()).execute(writer)).toEqual({ hiddenFromSearch: true, reason: "not_production", googleConnection: "not_connected" });
    expect(await new GetSiteStatus({ indexable: true }, new InMemorySettingsRepository()).execute(writer)).toMatchObject({ hiddenFromSearch: false, reason: null });
  });

  it("reads the identity with its brand tokens; the default before any save", async () => {
    const k = siteSettingsKit();
    expect(await new GetSiteIdentity(k.settings).execute()).toMatchObject({ siteName: IDENTITY_DEFAULTS.siteName, brandTokens: { dark: { primary: "#4fbfa8" } } });
    await k.save.execute(owner, { key: "identity", value: blue, version: 0 });
    expect((await new GetSiteIdentity(k.settings).execute()).brandTokens.light.primary).toBe("#1f4e8c");
  });
});

describe("navigation groups through SaveSettingsGroup (spec 08 slice 4)", () => {
  it("refuses a menu section that doesn't exist and writes nothing", async () => {
    const k = siteSettingsKit();
    const section = { id: "m1", kind: "section" as const, sectionId: "sec-gone", label: { ar: "", en: "" }, visible: true };
    await expect(k.save.execute(owner, { key: "menu", value: { items: [...menuGroup.defaults.items, section] }, version: 0 })).rejects.toMatchObject({ code: "SETTINGS_REFERENCE_INVALID" });
    expect(await k.changes.list({ keys: ["menu"], page: 1, pageSize: 10 })).toMatchObject({ total: 0 });
    k.targets.sections.add("sec-gone");
    await k.save.execute(owner, { key: "menu", value: { items: [...menuGroup.defaults.items, section] }, version: 0 });
    expect(k.revalidator.tags).toEqual(["settings:menu"]);
  });

  it("doesn't check sections again when only the home blocks change", async () => {
    const k = siteSettingsKit();
    const blocks = homeGroup.defaults.blocks.map((block) => ({ ...block, visible: block.key !== "breaking" }));
    const view = await k.save.execute(actorWith(["siteNav"]), { key: "home", value: { blocks }, version: 0 });
    expect(view.version).toBe(1);
    expect(k.revalidator.tags).toEqual(["settings:home"]);
  });
});
