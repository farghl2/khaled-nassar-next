/**
 * Posts waiting to be sent, kept on the phone in IndexedDB (photos included) so a weak signal or a
 * closed tab loses nothing ("Waiting to send", A-QUICK-01 and the live composer). Falls back to memory
 * when IndexedDB is unavailable (private windows); a post then waits only while the page is open.
 * Each feature has its own database, so quick posts and live updates never mix.
 */
export type OutboxItem = { clientId: string; queuedAt: string };

export type Outbox<T extends OutboxItem> = {
  put(item: T): Promise<void>;
  list(): Promise<T[]>;
  remove(clientId: string): Promise<void>;
};

const STORE = "outbox";

export function createOutbox<T extends OutboxItem>(database: string): Outbox<T> {
  const memory = new Map<string, T>();

  const open = () =>
    new Promise<IDBDatabase | null>((resolve) => {
      try {
        const request = indexedDB.open(database, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "clientId" });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

  const run = async <R>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<R>): Promise<R | null> => {
    const db = await open();
    if (!db) return null;
    return new Promise((resolve) => {
      const request = work(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    });
  };

  return {
    async put(item) {
      memory.set(item.clientId, item);
      await run("readwrite", (store) => store.put(item));
    },
    async list() {
      const stored = (await run<T[]>("readonly", (store) => store.getAll())) ?? [];
      const all = new Map([...memory, ...stored.map((item) => [item.clientId, item] as const)]);
      return [...all.values()].sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
    },
    async remove(clientId) {
      memory.delete(clientId);
      await run("readwrite", (store) => store.delete(clientId));
    },
  };
}
