/** Makes new ids. Behind a port so tests can use predictable ids. */
export interface IdGenerator {
  newId(): string;
}
