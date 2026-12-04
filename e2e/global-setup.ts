import { assertLocalDatabase } from "../src/server/platform/testing/local-database-guard";

/** E2E tests create staff, sessions and articles: never against a cloud database. */
export default function globalSetup(): void {
  assertLocalDatabase(process.env.DATABASE_URL);
}
