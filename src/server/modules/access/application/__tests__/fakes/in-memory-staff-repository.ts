import { StaffMember } from "../../../domain/staff-member";
import type { StaffActivityRecord, StaffListFilter, StaffRepository, StaffRole } from "../../ports/staff-repository.port";

export class InMemoryStaffRepository implements StaffRepository {
  members = new Map<string, StaffMember>();
  roles = new Map<string, StaffRole>();
  createdBy = new Map<string, string | null>();
  activity: { userId: string; record: StaffActivityRecord }[] = [];

  addRole(role: StaffRole): this {
    this.roles.set(role.id, role);
    return this;
  }

  add(member: StaffMember): this {
    this.members.set(member.id, member);
    return this;
  }

  addActivity(userId: string, record: StaffActivityRecord): this {
    this.activity.push({ userId, record });
    return this;
  }

  async findByEmail(email: string): Promise<StaffMember | null> {
    return copy([...this.members.values()].find((member) => member.props.email === email.toLowerCase()));
  }

  async findById(id: string): Promise<StaffMember | null> {
    return copy(this.members.get(id));
  }

  async list(filter: StaffListFilter): Promise<{ items: StaffMember[]; total: number }> {
    const q = filter.q?.trim().toLowerCase();
    const filtered = [...this.members.values()]
      .filter((m) => {
        if (filter.status && m.props.status !== filter.status) return false;
        if (filter.roleId && m.props.roleId !== filter.roleId) return false;
        if (q && !m.props.name.toLowerCase().includes(q) && !m.props.email.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (b.props.createdAt?.getTime() ?? 0) - (a.props.createdAt?.getTime() ?? 0));
    const offset = (filter.page - 1) * filter.pageSize;
    return {
      items: filtered.slice(offset, offset + filter.pageSize).map((m) => new StaffMember({ ...m.props })),
      total: filtered.length,
    };
  }

  async findRole(roleId: string): Promise<StaffRole | null> {
    return this.roles.get(roleId) ?? null;
  }

  async findRoleByKey(key: string): Promise<StaffRole | null> {
    return [...this.roles.values()].find((role) => role.key === key) ?? null;
  }

  async listRoles(): Promise<StaffRole[]> {
    return [...this.roles.values()];
  }

  async listActivity(userId: string, page: number, pageSize: number): Promise<{ items: StaffActivityRecord[]; total: number }> {
    const matching = this.activity
      .filter((entry) => entry.userId === userId)
      .map((entry) => entry.record)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const offset = (page - 1) * pageSize;
    return { items: matching.slice(offset, offset + pageSize), total: matching.length };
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

  async expireAccessBefore(now: Date): Promise<string[]> {
    const expiredIds: string[] = [];
    for (const member of this.members.values()) {
      if (member.props.status === "active" && member.props.removedAt === null && member.props.accessEndsAt !== null && member.props.accessEndsAt < now) {
        member.props.status = "expired";
        expiredIds.push(member.id);
      }
    }
    return expiredIds;
  }
}

/** Use cases get a copy, as from a database, so a test sees only what was saved. */
function copy(member: StaffMember | undefined): StaffMember | null {
  return member ? new StaffMember({ ...member.props }) : null;
}
