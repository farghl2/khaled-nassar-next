import { Role } from "../../../domain/role";
import type { RoleRepository } from "../../ports/role-repository.port";
import type { InMemoryStaffRepository } from "./in-memory-staff-repository";

export class InMemoryRoleRepository implements RoleRepository {
  roles = new Map<string, Role>();

  constructor(private readonly staff?: InMemoryStaffRepository) {}

  add(role: Role): this {
    this.roles.set(role.id, copy(role));
    return this;
  }

  async findAll(): Promise<Role[]> {
    return [...this.roles.values()].map((role) => this.withMemberCount(role));
  }

  async findById(id: string): Promise<Role | null> {
    const role = this.roles.get(id);
    return role ? this.withMemberCount(role) : null;
  }

  async findByKey(key: string): Promise<Role | null> {
    const role = [...this.roles.values()].find((item) => item.props.key === key);
    return role ? this.withMemberCount(role) : null;
  }

  async create(role: Role): Promise<void> {
    this.roles.set(role.id, copy(role));
  }

  async save(role: Role): Promise<void> {
    this.roles.set(role.id, copy(role));
  }

  async delete(id: string): Promise<void> {
    this.roles.delete(id);
  }

  private withMemberCount(role: Role): Role {
    const count = this.staff
      ? [...this.staff.members.values()].filter((m) => m.props.roleId === role.id).length
      : role.props.memberCount;
    return new Role({ ...role.props, memberCount: count, permissions: [...role.props.permissions] });
  }
}

function copy(role: Role): Role {
  return new Role({ ...role.props, permissions: [...role.props.permissions] });
}
