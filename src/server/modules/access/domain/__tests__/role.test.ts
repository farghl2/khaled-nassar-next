import { describe, expect, it } from "vitest";
import { OwnerProtectedError, RoleInUseError } from "../access-errors";
import { Role, buildRoleKey, resolveUpdatedPermissions } from "../role";

describe("Role domain", () => {
  it("builds a role-<slug> key from the English name", () => {
    expect(buildRoleKey("Senior Editor!")).toBe("role-senior-editor");
    expect(buildRoleKey("  Desk   Lead 2 ")).toBe("role-desk-lead-2");
    expect(buildRoleKey("محرر")).toBe("role-custom");
  });

  it("expands requirements when creating a custom role", () => {
    const role = Role.createCustom({
      id: "role-1",
      key: "role-breaking-desk",
      nameAr: "قسم العاجل",
      nameEn: "Breaking desk",
      descriptionAr: null,
      descriptionEn: null,
      permissions: ["breaking"],
    });

    expect(new Set(role.props.permissions)).toEqual(new Set(["breaking", "publish", "editOwn", "draft"]));
  });

  it("expands requirements when adding permissions and cascades when removing", () => {
    const expanded = resolveUpdatedPermissions(["draft"], ["draft", "breaking"]);
    expect(new Set(expanded)).toEqual(new Set(["draft", "editOwn", "publish", "breaking"]));

    const cascaded = resolveUpdatedPermissions(
      ["draft", "editOwn", "editOthers", "publish", "breaking", "delete", "corrections", "media"],
      ["draft", "editOthers", "publish", "breaking", "delete", "corrections", "media"],
    );
    expect(new Set(cascaded)).toEqual(new Set(["draft", "media"]));
  });

  it("protects the fixed owner role from edit, copy, and delete", () => {
    const owner = new Role({
      id: "role-owner",
      key: "owner",
      nameAr: "سوبر أدمن",
      nameEn: "Super admin",
      descriptionAr: null,
      descriptionEn: null,
      isSystem: true,
      isFixed: true,
      memberCount: 1,
      permissions: ["people"],
    });

    expect(() => owner.assertEditable()).toThrow(OwnerProtectedError);
    expect(() => owner.assertCopyable()).toThrow(OwnerProtectedError);
    expect(() => owner.assertDeletable()).toThrow(OwnerProtectedError);
  });

  it("prevents deleting a role that still has members", () => {
    const writer = new Role({
      id: "role-writer",
      key: "writer",
      nameAr: "كاتب",
      nameEn: "Writer",
      descriptionAr: null,
      descriptionEn: null,
      isSystem: true,
      isFixed: false,
      memberCount: 2,
      permissions: ["draft", "editOwn", "media"],
    });

    expect(() => writer.assertDeletable()).toThrow(RoleInUseError);

    const emptyWriter = new Role({ ...writer.props, memberCount: 0 });
    expect(() => emptyWriter.assertDeletable()).not.toThrow();
  });
});
