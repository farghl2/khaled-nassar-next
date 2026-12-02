import type { Redirect } from "../../../domain/redirect";
import type { RedirectRepository } from "../../../domain/redirect-repository";

export class InMemoryRedirectRepository implements RedirectRepository {
  rows = new Map<string, Redirect>();

  async findByFromPath(fromPath: string) {
    return this.rows.get(fromPath) ?? null;
  }
  async repointTo(oldToPath: string, newToPath: string) {
    for (const row of this.rows.values()) if (row.toPath === oldToPath) row.toPath = newToPath;
  }
  async deleteFrom(fromPath: string) {
    this.rows.delete(fromPath);
  }
  async upsert(redirect: Redirect) {
    this.rows.set(redirect.fromPath, { ...redirect });
  }
}
