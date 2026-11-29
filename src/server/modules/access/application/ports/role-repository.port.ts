import type { Role } from "../../domain/role";

export interface RoleRepository {
  findAll(): Promise<Role[]>;
  findById(id: string): Promise<Role | null>;
  findByKey(key: string): Promise<Role | null>;
  create(role: Role): Promise<void>;
  save(role: Role): Promise<void>;
  delete(id: string): Promise<void>;
}
