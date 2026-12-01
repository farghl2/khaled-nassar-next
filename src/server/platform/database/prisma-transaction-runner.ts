import { AsyncLocalStorage } from "node:async_hooks";
import type { Prisma } from "./generated/client";
import type { PrismaClient } from "./prisma-client";
import type { TransactionRunner } from "./transaction-runner.port";

export type PrismaQueryable = PrismaClient | Prisma.TransactionClient;

const txStorage = new AsyncLocalStorage<Prisma.TransactionClient>();

/** Returns the active transaction client inside TransactionRunner.run, or the base PrismaClient. */
export function activePrismaClient(base: PrismaClient): PrismaQueryable {
  return txStorage.getStore() ?? base;
}

/**
 * Runs work with no active transaction, even when called from inside one. For jobs that run later:
 * by then the transaction that queued them has finished, and its client can't be used anymore.
 */
export function outsideTransaction<T>(work: () => T): T {
  return txStorage.exit(work);
}

export class PrismaTransactionRunner implements TransactionRunner {
  constructor(private readonly prisma: PrismaClient) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    if (txStorage.getStore()) {
      return work();
    }
    return this.prisma.$transaction(async (tx) => txStorage.run(tx, work));
  }
}
