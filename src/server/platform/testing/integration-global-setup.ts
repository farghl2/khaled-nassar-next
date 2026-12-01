import "dotenv/config";
import { assertLocalDatabase } from "./local-database-guard";

/** Vitest global setup for the integration project: stop before any test touches a cloud database. */
export default function setup(): void {
  assertLocalDatabase(process.env.DATABASE_URL);
}
