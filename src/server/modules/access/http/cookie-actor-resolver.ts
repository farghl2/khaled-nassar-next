import type { Actor } from "@/server/platform/permissions/actor";
import type { ActorResolver, ResolveActorOptions } from "@/server/platform/permissions/actor-resolver.port";
import type { GetCurrentActor } from "../application/get-current-actor.use-case";
import { readSessionToken } from "./session-cookie";

/** The ActorResolver every module's routes use: session cookie → signed-in staff member. */
export class CookieActorResolver implements ActorResolver {
  constructor(private readonly getCurrentActor: () => GetCurrentActor) {}

  async resolve(request: Request, options?: ResolveActorOptions): Promise<Actor> {
    return (await this.getCurrentActor().execute(readSessionToken(request), options)).actor;
  }
}
