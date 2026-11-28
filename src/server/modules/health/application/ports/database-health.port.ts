/** Answers "can we talk to the database right now?". Implemented in infrastructure. */
export interface DatabaseHealthPort {
  isReachable(): Promise<boolean>;
}
