import { PermissionDeniedError, ForbiddenError } from "@/server/platform/errors/application-errors";
import { can, requireAnyPermission, requireOwner, requirePermission, type Actor } from "../actor";

const actor = (overrides: Partial<Actor> = {}): Actor => ({
  id: "0193f2d0-0000-7000-8000-000000000001",
  name: "Sara",
  email: "sara@example.com",
  roleKey: "writer",
  roleName: { ar: "كاتب", en: "Writer" },
  isOwner: false,
  permissions: new Set(["draft", "editOwn", "media"]),
  dashboardLanguage: "ar",
  ...overrides,
});

describe("permission checks (A-USER-05)", () => {
  it("allows a permission the actor's role has", () => {
    expect(can(actor(), "media")).toBe(true);
    expect(() => requirePermission(actor(), "media")).not.toThrow();
  });

  it("refuses a permission the role doesn't have", () => {
    expect(can(actor(), "publish")).toBe(false);
    expect(() => requirePermission(actor(), "publish")).toThrow(PermissionDeniedError);
  });

  it("lets only the owner through owner-only actions", () => {
    expect(() => requireOwner(actor({ isOwner: true, roleKey: "owner" }))).not.toThrow();
    expect(() => requireOwner(actor())).toThrow(ForbiddenError);
  });

  it("names the missing owner rule in the error code", () => {
    try {
      requireOwner(actor());
    } catch (error) {
      expect((error as ForbiddenError).code).toBe("OWNER_ONLY");
    }
  });

  it("lets an actor through when they hold any one of several permissions", () => {
    expect(() => requireAnyPermission(actor(), ["taxonomy", "draft"])).not.toThrow();
    expect(() => requireAnyPermission(actor(), ["taxonomy", "viewContent"])).toThrow(PermissionDeniedError);
  });
});
