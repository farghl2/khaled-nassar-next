import crypto from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { Pool } from "pg";

/** Signed-in staff for the settings suites (spec 08): sessions written straight to the test database. */
const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");
const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5442/khaled_nassar?schema=public";
let openPool: Pool | null = null;
export const pool = { query: ((...args: Parameters<Pool["query"]>) => (openPool ??= new Pool({ connectionString: DATABASE_URL })).query(...args)) as Pool["query"] };

/** A signed-in staff member: the owner, or someone whose role holds only `permissions`. */
export async function staff(permissions: string[] | "owner"): Promise<string> {
  let roleId: string;
  if (permissions === "owner") {
    roleId = (await pool.query<{ id: string }>("SELECT id FROM role WHERE key = 'owner'")).rows[0]!.id;
  } else {
    roleId = crypto.randomUUID();
    await pool.query("INSERT INTO role (id, key, name_ar, name_en, updated_at) VALUES ($1, $2, 'دور تجريبي', 'Test role', now())", [roleId, `e2e-${roleId.slice(0, 8)}`]);
    for (const key of permissions) await pool.query("INSERT INTO role_permission (role_id, permission_key) VALUES ($1, $2)", [roleId, key]);
  }
  const id = crypto.randomUUID();
  const token = `e2e-settings-${id}`;
  const now = new Date();
  await pool.query(
    `INSERT INTO app_user (id, name, email, password_hash, role_id, status, must_change_password, two_factor_enabled, dashboard_language, created_at, updated_at)
     VALUES ($1, $2, $3, 'e2e', $4, 'active', false, true, 'ar', $5, $5)`,
    [id, `E2E settings ${id.slice(0, 6)}`, `e2e-settings-${id}@example.com`, roleId, now],
  );
  await pool.query(
    `INSERT INTO user_session (id, user_id, token_hash, level, device, country, created_at, updated_at, expires_at, last_seen_at)
     VALUES ($1, $2, $3, 'full', 'Playwright', 'KW', $4, $4, $5, $4)`,
    [crypto.randomUUID(), id, sha256(token), now, new Date(now.getTime() + 86_400_000)],
  );
  return token;
}

export const NO_ACCESS = "ما عندك صلاحية لهذا القسم";

export async function signIn(context: BrowserContext, token: string, baseURL: string) {
  await context.addCookies([{ name: "kn_session", value: token, url: baseURL }]);
}

