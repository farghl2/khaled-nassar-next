import { StaffMember } from "../../../domain/staff-member";
import type { StaffRepository, StaffRole } from "../../ports/staff-repository.port";

export class InMemoryStaffRepository implements StaffRepository {
  members = new Map<string, StaffMember>();
  roles = new Map<string, StaffRole>();
  createdBy = new Map<string, string | null>();

  addRole(role: StaffRole): this {
    this.roles.set(role.id, role);
    return this;
  }

  add(member: StaffMember): this {
    this.members.set(member.id, member);
    return this;
  }

  async findByEmail(email: string): Promise<StaffMember | null> {
    return copy([...this.members.values()].find((member) => member.props.email === email.toLowerCase()));
  }

  async findById(id: string): Promise<StaffMember | null> {
    return copy(this.members.get(id));
  }

  async findRole(roleId: string): Promise<StaffRole | null> {
    return this.roles.get(roleId) ?? null;
  }

  async findRoleByKey(key: string): Promise<StaffRole | null> {
    return [...this.roles.values()].find((role) => role.key === key) ?? null;
  }

  async ownerExists(): Promise<boolean> {
    return [...this.members.values()].some((member) => this.roles.get(member.props.roleId)?.key === "owner");
  }

  async create(member: StaffMember, createdById: string | null): Promise<void> {
    this.members.set(member.id, new StaffMember({ ...member.props }));
    this.createdBy.set(member.id, createdById);
  }

  async save(member: StaffMember): Promise<void> {
    this.members.set(member.id, new StaffMember({ ...member.props }));
  }
}

/** Use cases get a copy, as from a database, so a test sees only what was saved. */
function copy(member: StaffMember | undefined): StaffMember | null {
  return member ? new StaffMember({ ...member.props }) : null;
}
