import { handleRoute } from "@/server/platform/http/handle-route";
import { jsonOk } from "@/server/platform/http/api-responses";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { createRoleRequestContract, updateRoleRequestContract } from "@/shared/contracts/roles.contract";
import type { CreateRole } from "../application/create-role.use-case";
import type { DeleteRole } from "../application/delete-role.use-case";
import type { GetRole } from "../application/get-role.use-case";
import type { ListPermissions } from "../application/list-permissions.use-case";
import type { ListRoles } from "../application/list-roles.use-case";
import type { UpdateRole } from "../application/update-role.use-case";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/permissions: returns the grouped permission catalog. */
export function createListPermissionsHandler(
  getUseCase: () => ListPermissions,
  getActorResolver: () => ActorResolver,
) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const groups = await getUseCase().execute(actor);
      return jsonOk(groups, { headers: NO_STORE });
    });
  };
}

/** GET /api/roles: lists all roles with member counts. */
export function createListRolesHandler(
  getUseCase: () => ListRoles,
  getActorResolver: () => ActorResolver,
) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const roles = await getUseCase().execute(actor);
      return jsonOk(roles, { headers: NO_STORE });
    });
  };
}

/** POST /api/roles: creates a new custom role (empty or copied). */
export function createCreateRoleHandler(
  getUseCase: () => CreateRole,
  getActorResolver: () => ActorResolver,
) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const body = createRoleRequestContract.parse(await request.json().catch(() => ({})));
      const role = await getUseCase().execute(actor, body);
      return jsonOk(role, { status: 201, headers: NO_STORE });
    }, request);
  };
}

/** GET /api/roles/[id]: loads one role with member count. */
export function createGetRoleHandler(
  getUseCase: () => GetRole,
  getActorResolver: () => ActorResolver,
) {
  return async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const { id } = await context.params;
      const role = await getUseCase().execute(actor, id);
      return jsonOk(role, { headers: NO_STORE });
    });
  };
}

/** PATCH /api/roles/[id]: updates a non-owner role's details and permissions. */
export function createUpdateRoleHandler(
  getUseCase: () => UpdateRole,
  getActorResolver: () => ActorResolver,
) {
  return async function PATCH(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const { id } = await context.params;
      const body = updateRoleRequestContract.parse(await request.json().catch(() => ({})));
      const role = await getUseCase().execute(actor, id, body);
      return jsonOk(role, { headers: NO_STORE });
    }, request);
  };
}

/** DELETE /api/roles/[id]: deletes an unused non-owner role. */
export function createDeleteRoleHandler(
  getUseCase: () => DeleteRole,
  getActorResolver: () => ActorResolver,
) {
  return async function DELETE(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const { id } = await context.params;
      await getUseCase().execute(actor, id);
      return new Response(null, { status: 204, headers: NO_STORE });
    }, request);
  };
}
