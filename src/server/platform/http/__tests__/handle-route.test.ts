import { describe, expect, it } from "vitest";
import { z } from "zod";
import { handleRoute } from "../handle-route";
import { jsonOk } from "../api-responses";
import { NotFoundError, PermissionDeniedError, ConflictError } from "@/server/platform/errors/application-errors";

describe("handleRoute", () => {
  it("returns the handler's response when nothing fails", async () => {
    const response = await handleRoute(async () => jsonOk({ id: "1" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { id: "1" } });
  });

  it("maps a zod validation error to 422 with fieldErrors", async () => {
    const schema = z.object({ title: z.string().min(3) });

    const response = await handleRoute(async () => jsonOk(schema.parse({ title: "a" })));

    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("VALIDATION_FAILED");
    expect(body.error.fieldErrors).toHaveProperty("title");
  });

  it.each([
    [new NotFoundError("ARTICLE_NOT_FOUND", "Article not found"), 404],
    [new PermissionDeniedError("publish"), 403],
    [new ConflictError("SLUG_TAKEN", "Slug taken"), 409],
  ])("maps %s to its status code", async (error, status) => {
    const response = await handleRoute(async () => {
      throw error;
    });

    expect(response.status).toBe(status);
    expect((await response.json()).error.code).toBe(error.code);
  });

  it("hides unexpected errors behind a generic 500", async () => {
    const response = await handleRoute(async () => {
      throw new Error("database password is wrong");
    });

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).not.toContain("password");
  });
});
