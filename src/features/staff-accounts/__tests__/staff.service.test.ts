import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { staffService } from "../services/staff.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe("Service Unit Test: staffService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("list GETs API_ENDPOINTS.staff.list with filters and returns data + meta", async () => {
    const data = [{ id: "u1", name: "Sara" }];
    const meta = { page: 1, pageSize: 20, total: 1, totalPages: 1 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data, meta } });

    const result = await staffService.list({ q: "sara", status: "active", page: 1 });

    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.staff.list, {
      params: { q: "sara", status: "active", page: 1 },
    });
    expect(result).toEqual({ items: data, meta });
  });

  it("listRoles GETs API_ENDPOINTS.staff.roles", async () => {
    const roles = [{ id: "r1", key: "writer", nameAr: "كاتب", nameEn: "Writer" }];
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: roles } });

    const result = await staffService.listRoles();

    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.staff.roles);
    expect(result).toEqual(roles);
  });

  it("create POSTs payload to API_ENDPOINTS.staff.list", async () => {
    const created = { id: "u2", name: "Noura" };
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: created } });
    const payload = {
      name: "Noura",
      email: "noura@example.com",
      password: "Strong-Password-99",
      roleId: "r1",
      mustChangePassword: true,
    };

    const result = await staffService.create(payload);

    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.staff.list, payload);
    expect(result).toEqual(created);
  });

  it("getById and update call detail endpoint", async () => {
    const member = { id: "u1", name: "Sara" };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: member } });
    expect(await staffService.getById("u1")).toEqual(member);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.staff.detail("u1"));

    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: { ...member, name: "Sara 2" } } });
    expect(await staffService.update("u1", { name: "Sara 2" })).toEqual({ ...member, name: "Sara 2" });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.staff.detail("u1"), { name: "Sara 2" });
  });

  it("resetPassword, resetTwoFactor, suspend, reactivate, remove call their respective endpoints", async () => {
    vi.mocked(httpClient.post).mockResolvedValue({ data: { data: { id: "u1" } } });
    vi.mocked(httpClient.delete).mockResolvedValue({ data: null });

    await staffService.resetPassword("u1", "Strong-Password-99");
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.staff.resetPassword("u1"), {
      password: "Strong-Password-99",
    });

    await staffService.resetTwoFactor("u1");
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.staff.resetTwoFactor("u1"));

    await staffService.suspend("u1");
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.staff.suspend("u1"));

    await staffService.reactivate("u1");
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.staff.reactivate("u1"));

    await staffService.remove("u1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.staff.detail("u1"));
  });

  it("getActivity and getSignIns GET paged history", async () => {
    const meta = { page: 1, pageSize: 20, total: 1, totalPages: 1 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [{ id: "a1" }], meta } });
    expect(await staffService.getActivity("u1", 1)).toEqual({ items: [{ id: "a1" }], meta });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.staff.activity("u1"), { params: { page: 1 } });

    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [{ id: "s1" }], meta } });
    expect(await staffService.getSignIns("u1", 1)).toEqual({ items: [{ id: "s1" }], meta });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.staff.signIns("u1"), { params: { page: 1 } });
  });

  it("propagates API errors", async () => {
    const error = { response: { status: 409, data: { error: { code: "EMAIL_TAKEN" } } } };
    vi.mocked(httpClient.post).mockRejectedValueOnce(error);

    await expect(
      staffService.create({
        name: "Sara",
        email: "sara@example.com",
        password: "Strong-Password-99",
        roleId: "r1",
        mustChangePassword: true,
      }),
    ).rejects.toBe(error);
  });
});
