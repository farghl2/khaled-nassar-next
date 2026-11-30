/** Runs multiple repository operations inside a single atomic transaction. */
export interface TransactionRunner {
  run<T>(work: () => Promise<T>): Promise<T>;
}
