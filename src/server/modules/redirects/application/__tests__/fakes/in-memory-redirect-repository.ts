import type { Redirect } from "../../../domain/redirect";
import type { RedirectRepository, RedirectRow } from "../../../domain/redirect-repository";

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
    const existing = this.rows.get(redirect.fromPath);
    this.rows.set(redirect.fromPath, { ...redirect, id: existing?.id ?? redirect.id });
    if (!this.created.has(redirect.fromPath)) this.created.set(redirect.fromPath, new Date(Date.UTC(2026, 0, 1, 0, 0, this.created.size)));
  }
  created = new Map<string, Date>();
  async findById(id: string): Promise<RedirectRow | null> {
    const row = [...this.rows.values()].find((candidate) => candidate.id === id);
    return row ? { ...row, createdAt: this.created.get(row.fromPath) ?? new Date(0) } : null;
  }
  async deleteById(id: string) {
    for (const [from, row] of this.rows) if (row.id === id) this.rows.delete(from);
  }
  async list(input: { q?: string; automatic?: boolean; page: number; pageSize: number }) {
    const q = input.q?.toLowerCase();
    const rows: RedirectRow[] = [...this.rows.values()]
      .filter((row) => (input.automatic === undefined || row.isAutomatic === input.automatic) && (!q || row.fromPath.toLowerCase().includes(q) || row.toPath.toLowerCase().includes(q)))
      .map((row) => ({ ...row, createdAt: this.created.get(row.fromPath) ?? new Date(0) }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return { items: rows.slice((input.page - 1) * input.pageSize, input.page * input.pageSize), total: rows.length };
  }
}
