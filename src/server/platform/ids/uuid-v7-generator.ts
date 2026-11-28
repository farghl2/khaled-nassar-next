import { v7 } from "uuid";
import type { IdGenerator } from "./id-generator.port";

/** UUIDv7: random, but sorts by creation time, so new rows land at the end of indexes (ERD conventions). */
export class UuidV7Generator implements IdGenerator {
  newId(): string {
    return v7();
  }
}
