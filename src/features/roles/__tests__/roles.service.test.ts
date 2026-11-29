import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { rolesService } from "../services/roles.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe("Service Unit Test: rolesService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("listPermissions GETs API_ENDPOINTS.permissions", async () => {
    const groups = [{ group: "content", permissions: [] }];
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: groups } });

    const res = await rolesService.listPermissions();

    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.permissions);
    expect(res).toEqual(groups);
  });

  it("listRoles and getRole call the expected endpoints", async () => {
    const roles = [{ id: "r1", key: "writer" }];
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: roles } });
    expect(await rolesService.listRoles()).toEqual(roles);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.roles.list);

    const role = { id: "r1", key: "writer" };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: role } });
    expect(await rolesService.getRole("r1")).toEqual(role);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.roles.detail("r1"));
  });

  it("createRole, updateRole, and deleteRole call the right methods and propagate errors", async () => {
    const created = { id: "r2", key: "role-desk" };
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: created } });
    const createPayload = { nameAr: "مكتب", nameEn: "Desk", permissions: ["draft"] };
    expect(await rolesService.createRole(createPayload)).toEqual(created);
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.roles.list, createPayload);

    const updated = { id: "r2", key: "role-desk", nameEn: "Updated" };
    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: updated } });
    expect(await rolesService.updateRole("r2", { nameEn: "Updated" })).toEqual(updated);
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.roles.detail("r2"), { nameEn: "Updated" });

    vi.mocked(httpClient.delete).mockResolvedValueOnce({ status: 204 });
    await rolesService.deleteRole("r2");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.roles.detail("r2"));

    vi.mocked(httpClient.delete).mockRejectedValueOnce(new Error("ROLE_IN_USE"));
    await expect(rolesService.deleteRole("r2")).rejects.toThrow("ROLE_IN_USE");
  });
});
