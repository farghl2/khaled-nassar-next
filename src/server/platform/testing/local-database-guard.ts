/** Hosts integration tests may write to: this machine, and the PostgreSQL service in CI. */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "postgres"]);

/**
 * Integration tests create accounts, sessions and audit entries (which can never be deleted).
 * They must only ever run against a local or CI database, never one in the cloud.
 */
export function assertLocalDatabase(databaseUrl: string | undefined): void {
  if (!databaseUrl) throw new Error("DATABASE_URL is not set; integration tests need the local database (docker compose up -d)");
  const host = new URL(databaseUrl).hostname.replace(/^\[|\]$/g, "");
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(
      `Integration tests refuse to run against ${host}: they write test data. Point DATABASE_URL at the local database, e.g. ` +
        "DATABASE_URL=postgresql://postgres:postgres@localhost:5442/khaled_nassar pnpm test:integration",
    );
  }
}
