import type { QueuedPost } from "../types/quick-publish.types";

/**
 * Posts waiting to be sent, kept on the phone in IndexedDB (photos included) so a weak signal or a
 * closed tab loses nothing (A-QUICK-01 "Waiting to send"). Falls back to memory when IndexedDB is
 * unavailable (private windows); the post then waits only while the page is open.
 */
const DB = "kn-quick-publish";
const STORE = "outbox";
const memory = new Map<string, QueuedPost>();

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "clientId" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    const request = work(db.transaction(STORE, mode).objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

export const outbox = {
  async put(post: QueuedPost): Promise<void> {
    memory.set(post.clientId, post);
    await run("readwrite", (store) => store.put(post));
  },
  async list(): Promise<QueuedPost[]> {
    const stored = (await run<QueuedPost[]>("readonly", (store) => store.getAll())) ?? [];
    const all = new Map([...memory, ...stored.map((post) => [post.clientId, post] as const)]);
    return [...all.values()].sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  },
  async remove(clientId: string): Promise<void> {
    memory.delete(clientId);
    await run("readwrite", (store) => store.delete(clientId));
  },
};
