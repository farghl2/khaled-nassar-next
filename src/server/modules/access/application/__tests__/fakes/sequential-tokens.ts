import type { TokenGenerator } from "../../ports/token-generator.port";

export class SequentialTokens implements TokenGenerator {
  private next = 1;

  newToken(): string {
    return `token-${this.next++}`;
  }

  hash(value: string): string {
    return `sha256(${value})`;
  }
}
