export interface EnqueueOptions {
  retryLimit?: number;
  retryDelay?: number;
  retryBackoff?: boolean;
  singletonKey?: string;
}

/** Background job queue port (implemented by PgBossJobQueue). */
export interface JobQueue {
  enqueue(name: string, payload: Record<string, unknown>, options?: EnqueueOptions): Promise<string | null>;
}
