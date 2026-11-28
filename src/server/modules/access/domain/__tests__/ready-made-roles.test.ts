import { ALL_PERMISSIONS } from "@/shared/vocabulary/permissions";
import { isClosedUnderRequirements } from "../permission-set";
import { OWNER_ROLE, READY_MADE_ROLES } from "../ready-made-roles";

describe("ready-made roles (A-USER-03)", () => {
  it("gives the owner every permission and fixes the role", () => {
    expect(new Set(OWNER_ROLE.permissions)).toEqual(new Set(ALL_PERMISSIONS));
    expect(OWNER_ROLE.isFixed).toBe(true);
  });

  it("has six editable ready-made roles besides the owner", () => {
    expect(READY_MADE_ROLES.map((role) => role.key)).toEqual(["editor", "writer", "social", "analyst", "proof", "ads"]);
    for (const role of READY_MADE_ROLES) expect(role.isFixed).toBe(false);
  });

  it("never gives a role a permission without what it needs", () => {
    for (const role of [OWNER_ROLE, ...READY_MADE_ROLES]) {
      expect(isClosedUnderRequirements(role.permissions), role.key).toBe(true);
    }
  });

  it("keeps people, site settings and ad approval with the owner", () => {
    for (const role of READY_MADE_ROLES) {
      expect(role.permissions).not.toContain("people");
      expect(role.permissions).not.toContain("adsApprove");
      expect(role.permissions).not.toContain("reviewsShow");
      expect(role.permissions.some((key) => key.startsWith("site"))).toBe(false);
    }
  });

  it("lets a writer draft, edit their own work and upload media, but not publish", () => {
    const writer = READY_MADE_ROLES.find((role) => role.key === "writer");
    expect(new Set(writer?.permissions)).toEqual(new Set(["draft", "editOwn", "media"]));
  });

  it("describes every role in both languages", () => {
    for (const role of [OWNER_ROLE, ...READY_MADE_ROLES]) {
      expect(role.nameAr && role.nameEn && role.descriptionAr && role.descriptionEn).toBeTruthy();
    }
  });
});
