import { ALL_PERMISSIONS } from "@/shared/vocabulary/permissions";
import { PERMISSION_CATALOG } from "../../domain/permission-catalog";
import { SyncPermissionCatalog } from "../sync-permission-catalog.use-case";
import { InMemoryAccessCatalog } from "./fakes/in-memory-access-catalog";

describe("SyncPermissionCatalog (runs on every deploy)", () => {
  it("writes every permission and its requirements from the catalog in code", async () => {
    const store = new InMemoryAccessCatalog();
    await new SyncPermissionCatalog(store).execute();

    expect(store.permissions.map((entry) => entry.key)).toEqual(PERMISSION_CATALOG.map((entry) => entry.key));
    expect(store.requirements).toContainEqual({ permissionKey: "breaking", requiresKey: "publish" });
  });

  it("creates the owner role with every permission", async () => {
    const store = new InMemoryAccessCatalog();
    await new SyncPermissionCatalog(store).execute();

    const owner = store.roles.get("owner");
    expect(owner?.isFixed).toBe(true);
    expect(new Set(owner?.permissions)).toEqual(new Set(ALL_PERMISSIONS));
  });

  it("creates the six ready-made roles the first time", async () => {
    const store = new InMemoryAccessCatalog();
    const result = await new SyncPermissionCatalog(store).execute();

    expect([...store.roles.keys()].sort()).toEqual(["ads", "analyst", "editor", "owner", "proof", "social", "writer"]);
    expect(result.rolesCreated).toEqual(["editor", "writer", "social", "analyst", "proof", "ads"]);
  });

  it("never overwrites a ready-made role the owner changed or deleted", async () => {
    const store = new InMemoryAccessCatalog();
    await new SyncPermissionCatalog(store).execute();
    store.roles.set("writer", { ...store.roles.get("writer")!, permissions: ["draft"] });
    store.roles.delete("analyst");
    store.markEverSeeded("analyst");

    const result = await new SyncPermissionCatalog(store).execute();

    expect(store.roles.get("writer")?.permissions).toEqual(["draft"]);
    expect(store.roles.has("analyst")).toBe(false);
    expect(result.rolesCreated).toEqual([]);
  });

  it("gives the owner a permission added to the catalog later", async () => {
    const store = new InMemoryAccessCatalog();
    await new SyncPermissionCatalog(store).execute();
    store.roles.set("owner", { ...store.roles.get("owner")!, permissions: ["people"] });

    await new SyncPermissionCatalog(store).execute();

    expect(new Set(store.roles.get("owner")?.permissions)).toEqual(new Set(ALL_PERMISSIONS));
  });
});
