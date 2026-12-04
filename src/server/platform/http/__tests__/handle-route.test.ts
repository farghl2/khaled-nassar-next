import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { handleRoute } from "../handle-route";
import { jsonOk } from "../api-responses";
import {
  ConflictError,
  ForbiddenError,
  LockedError,
  NotFoundError,
  PermissionDeniedError,
  RateLimitedError,
  UnauthenticatedError,
} from "@/server/platform/errors/application-errors";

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

describe("handleRoute: sign-in and abuse errors", () => {
  it("maps UnauthenticatedError to 401", async () => {
    const response = await handleRoute(async () => {
      throw new UnauthenticatedError();
    });
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
  });

  it("maps LockedError to 423 with Retry-After in seconds", async () => {
    const response = await handleRoute(async () => {
      throw new LockedError("ACCOUNT_LOCKED", "Locked", 900);
    });
    expect(response.status).toBe(423);
    expect(response.headers.get("Retry-After")).toBe("900");
  });

  it("maps RateLimitedError to 429 with Retry-After", async () => {
    const response = await handleRoute(async () => {
      throw new RateLimitedError(42);
    });
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect((await response.json()).error.code).toBe("RATE_LIMITED");
  });

  it("maps ForbiddenError to 403 with its own code", async () => {
    const response = await handleRoute(async () => {
      throw new ForbiddenError("OWNER_ONLY", "Only the owner can do this");
    });
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("OWNER_ONLY");
  });
});

describe("handleRoute: Origin check on writes (CSRF, ADR 007)", () => {
  const ok = async () => jsonOk({ done: true });
  const request = (method: string, origin?: string) =>
    new Request("https://khaled.example/api/staff", { method, headers: origin ? { Origin: origin } : {} });

  it("lets a write from the same origin through", async () => {
    const response = await handleRoute(ok, request("POST", "https://khaled.example"));
    expect(response.status).toBe(200);
  });

  it.each(["POST", "PATCH", "PUT", "DELETE"])("refuses a %s from another origin", async (method) => {
    const response = await handleRoute(ok, request(method, "https://evil.example"));
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("BAD_ORIGIN");
  });

  it("refuses a write without an Origin header", async () => {
    const response = await handleRoute(ok, request("POST"));
    expect(response.status).toBe(403);
  });

  it("lets reads through without an Origin header", async () => {
    const response = await handleRoute(ok, request("GET"));
    expect(response.status).toBe(200);
  });

  it("accepts the public site origin when the app runs behind a proxy", async () => {
    const behindProxy = new Request("http://0.0.0.0:3000/api/staff", { method: "POST", headers: { Origin: "https://khaled.example" } });
    const response = await handleRoute(ok, behindProxy, { allowedOrigins: ["https://khaled.example"] });
    expect(response.status).toBe(200);
  });

  it("doesn't run the handler when the origin is wrong", async () => {
    const handler = vi.fn(ok);
    await handleRoute(handler, request("POST", "https://evil.example"));
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("handleRoute: Next.js internal errors", () => {
  it("hands Next.js its own control errors (prerender bail-out, redirect, notFound) instead of answering 500", async () => {
    const { notFound } = await import("next/navigation");
    await expect(handleRoute(async () => notFound())).rejects.toMatchObject({ digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK") });
  });
});

describe("handleRoute: error meta", () => {
  it("puts an error's meta next to the error, for 409s that explain what blocks them", async () => {
    class BlockedError extends ConflictError {
      constructor() {
        super("SECTION_HAS_ARTICLES", "Move the articles first");
        this.meta = { total: 2 };
      }
    }

    const response = await handleRoute(async () => {
      throw new BlockedError();
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: { code: "SECTION_HAS_ARTICLES", message: "Move the articles first" }, meta: { total: 2 } });
  });
});
