import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import {
  createStaffRequestContract,
  resetStaffPasswordRequestContract,
  staffListQueryContract,
  staffPageQueryContract,
  updateStaffRequestContract,
} from "@/shared/contracts/staff.contract";
import type { CreateStaffMember } from "../application/create-staff-member.use-case";
import type { GetStaffActivity } from "../application/get-staff-activity.use-case";
import type { GetStaffMember } from "../application/get-staff-member.use-case";
import type { GetStaffSignIns } from "../application/get-staff-sign-ins.use-case";
import type { ListStaffRoles } from "../application/list-staff-roles.use-case";
import type { ListStaff } from "../application/list-staff.use-case";
import type { ReactivateStaffMember } from "../application/reactivate-staff-member.use-case";
import type { RemoveStaffMember } from "../application/remove-staff-member.use-case";
import type { ResetStaffPassword } from "../application/reset-staff-password.use-case";
import type { ResetStaffTwoFactor } from "../application/reset-staff-two-factor.use-case";
import type { SuspendStaffMember } from "../application/suspend-staff-member.use-case";
import type { UpdateStaffMember } from "../application/update-staff-member.use-case";

const NO_STORE = { "Cache-Control": "no-store" };
const idParamSchema = z.object({ id: z.uuid() });
type IdRouteContext = { params: Promise<{ id: string }> };

export function createListStaffHandler(getActor: () => ActorResolver, getUseCase: () => ListStaff) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const query = staffListQueryContract.parse(Object.fromEntries(new URL(request.url).searchParams));
      const result = await getUseCase().execute(actor, query);
      return jsonOk(result.items, { meta: result.meta, headers: NO_STORE });
    });
  };
}

export function createListStaffRolesHandler(getActor: () => ActorResolver, getUseCase: () => ListStaffRoles) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const roles = await getUseCase().execute(actor);
      return jsonOk(roles, { headers: NO_STORE });
    });
  };
}

export function createCreateStaffHandler(getActor: () => ActorResolver, getUseCase: () => CreateStaffMember) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const body = createStaffRequestContract.parse(await request.json().catch(() => ({})));
      const created = await getUseCase().execute(actor, {
        ...body,
        accessEndsAt: body.accessEndsAt ? new Date(body.accessEndsAt) : null,
      });
      return jsonOk(created, { status: 201, headers: NO_STORE });
    }, request);
  };
}

export function createGetStaffHandler(getActor: () => ActorResolver, getUseCase: () => GetStaffMember) {
  return async function GET(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const member = await getUseCase().execute(actor, id);
      return jsonOk(member, { headers: NO_STORE });
    });
  };
}

export function createUpdateStaffHandler(getActor: () => ActorResolver, getUseCase: () => UpdateStaffMember) {
  return async function PATCH(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const body = updateStaffRequestContract.parse(await request.json().catch(() => ({})));
      const updated = await getUseCase().execute(actor, id, {
        ...body,
        accessEndsAt:
          body.accessEndsAt === undefined ? undefined : body.accessEndsAt === null ? null : new Date(body.accessEndsAt),
      });
      return jsonOk(updated, { headers: NO_STORE });
    }, request);
  };
}

export function createResetStaffPasswordHandler(getActor: () => ActorResolver, getUseCase: () => ResetStaffPassword) {
  return async function POST(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const { password } = resetStaffPasswordRequestContract.parse(await request.json().catch(() => ({})));
      await getUseCase().execute(actor, id, password);
      return new Response(null, { status: 204, headers: NO_STORE });
    }, request);
  };
}

export function createResetStaffTwoFactorHandler(getActor: () => ActorResolver, getUseCase: () => ResetStaffTwoFactor) {
  return async function POST(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      await getUseCase().execute(actor, id);
      return new Response(null, { status: 204, headers: NO_STORE });
    }, request);
  };
}

export function createSuspendStaffHandler(getActor: () => ActorResolver, getUseCase: () => SuspendStaffMember) {
  return async function POST(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const updated = await getUseCase().execute(actor, id);
      return jsonOk(updated, { headers: NO_STORE });
    }, request);
  };
}

export function createReactivateStaffHandler(getActor: () => ActorResolver, getUseCase: () => ReactivateStaffMember) {
  return async function POST(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const updated = await getUseCase().execute(actor, id);
      return jsonOk(updated, { headers: NO_STORE });
    }, request);
  };
}

export function createRemoveStaffHandler(getActor: () => ActorResolver, getUseCase: () => RemoveStaffMember) {
  return async function DELETE(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      await getUseCase().execute(actor, id);
      return new Response(null, { status: 204, headers: NO_STORE });
    }, request);
  };
}

export function createGetStaffActivityHandler(getActor: () => ActorResolver, getUseCase: () => GetStaffActivity) {
  return async function GET(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const { page } = staffPageQueryContract.parse(Object.fromEntries(new URL(request.url).searchParams));
      const result = await getUseCase().execute(actor, id, page);
      return jsonOk(result.items, { meta: result.meta, headers: NO_STORE });
    });
  };
}

export function createGetStaffSignInsHandler(getActor: () => ActorResolver, getUseCase: () => GetStaffSignIns) {
  return async function GET(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActor().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const { page } = staffPageQueryContract.parse(Object.fromEntries(new URL(request.url).searchParams));
      const result = await getUseCase().execute(actor, id, page);
      return jsonOk(result.items, { meta: result.meta, headers: NO_STORE });
    });
  };
}
