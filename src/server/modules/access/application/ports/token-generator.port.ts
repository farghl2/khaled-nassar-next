/** Session tokens: random for the cookie, only their hash is stored. */
export interface TokenGenerator {
  newToken(): string;
  hash(value: string): string;
}
