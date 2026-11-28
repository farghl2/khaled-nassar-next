import { RecordingAuditLog, SequentialIds, MovableClock } from "@/server/platform/testing/fakes";
import { ConflictError, InvalidInputError } from "@/server/platform/errors/application-errors";
import { CreateOwner } from "../create-owner.use-case";
import { FakePasswordHasher } from "./fakes/fake-password-hasher";
import { InMemoryStaffRepository } from "./fakes/in-memory-staff-repository";
import { NOW, OWNER_ROLE, staffMember } from "./fixtures";

function setUp(staff = new InMemoryStaffRepository().addRole(OWNER_ROLE)) {
  const audit = new RecordingAuditLog();
  return { staff, audit, createOwner: new CreateOwner(staff, new FakePasswordHasher(), audit, new SequentialIds(), new MovableClock(NOW)) };
}

const input = { name: " Khaled Nassar ", email: " Khaled@Example.com ", password: "Bahar-Gulf-2026!" };

describe("CreateOwner (pnpm owner:create)", () => {
  it("creates the first owner, ready to set up 2FA at first sign-in", async () => {
    const { createOwner, staff, audit } = setUp();

    const { id } = await createOwner.execute(input);

    const owner = await staff.findById(id);
    expect(owner?.props).toMatchObject({
      name: "Khaled Nassar",
      email: "khaled@example.com",
      passwordHash: "hashed:Bahar-Gulf-2026!",
      roleId: OWNER_ROLE.id,
      mustChangePassword: false,
      twoFactorEnabled: false,
      status: "active",
    });
    expect(audit.actions()).toEqual(["owner_created"]);
  });

  it("refuses when an owner already exists", async () => {
    const staff = new InMemoryStaffRepository().addRole(OWNER_ROLE).add(staffMember({ roleId: OWNER_ROLE.id }));
    await expect(setUp(staff).createOwner.execute(input)).rejects.toThrow(ConflictError);
  });

  it("refuses a weak password, saying why", async () => {
    const error = await setUp().createOwner.execute({ ...input, password: "short" }).catch((thrown) => thrown);
    expect(error).toBeInstanceOf(InvalidInputError);
    expect(error.fieldErrors.password).toContain("too_short");
  });

  it("refuses an empty name or a bad email", async () => {
    await expect(setUp().createOwner.execute({ ...input, name: "  " })).rejects.toThrow(InvalidInputError);
    await expect(setUp().createOwner.execute({ ...input, email: "not-an-email" })).rejects.toThrow(InvalidInputError);
  });

  it("asks to sync the catalog first when the owner role is missing", async () => {
    await expect(setUp(new InMemoryStaffRepository()).createOwner.execute(input)).rejects.toThrow(/db:deploy/);
  });
});
