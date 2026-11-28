import type { Actor } from "./actor";

export type ResolveActorOptions = {
  /**
   * Accept a partial session (password checked, sign-in not finished). Only the sign-in steps
   * (change password, set up or verify 2FA) pass this; every other route needs a full session.
   */
  allowPartial?: boolean;
};

/** Finds who is making a request from its session cookie. Implemented by the access module. */
export interface ActorResolver {
  resolve(request: Request, options?: ResolveActorOptions): Promise<Actor>;
}
