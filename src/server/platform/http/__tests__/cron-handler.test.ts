import { createCronHandler } from "../cron-handler";

const request = (authorization?: string) =>
  new Request("https://khaled.example/api/cron/nightly", { headers: authorization ? { Authorization: authorization } : {} });

describe("createCronHandler (Vercel Cron: nightly jobs without a worker)", () => {
  it("runs every job in order and reports each one", async () => {
    const ran: string[] = [];
    const handler = createCronHandler(
      {
        first: async () => {
          ran.push("first");
          return { count: 2 };
        },
        second: async () => void ran.push("second"),
      },
      () => "s3cret",
    );

    const response = await handler(request("Bearer s3cret"));

    expect(response.status).toBe(200);
    expect(ran).toEqual(["first", "second"]);
    expect((await response.json()).data).toEqual({ first: { ok: true, result: { count: 2 } }, second: { ok: true } });
  });

  it("keeps going when one job fails, and answers 500 so the failure shows in Vercel", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = createCronHandler(
      { broken: async () => { throw new Error("database down"); }, after: async () => ({ count: 1 }) },
      () => "s3cret",
    );

    const response = await handler(request("Bearer s3cret"));

    expect(response.status).toBe(500);
    const { data } = await response.json();
    expect(data.broken).toEqual({ ok: false, error: "database down" });
    expect(data.after).toEqual({ ok: true, result: { count: 1 } });
    errors.mockRestore();
  });

  it.each([undefined, "Bearer wrong", "s3cret"])("refuses a call without the right secret (%s)", async (authorization) => {
    const job = vi.fn(async () => {});
    const response = await createCronHandler({ job }, () => "s3cret")(request(authorization));
    expect(response.status).toBe(401);
    expect(job).not.toHaveBeenCalled();
  });

  it("refuses everything when no secret is configured", async () => {
    const job = vi.fn(async () => {});
    const response = await createCronHandler({ job }, () => undefined)(request("Bearer "));
    expect(response.status).toBe(503);
    expect(job).not.toHaveBeenCalled();
  });
});

describe("createCronHandler at build time", () => {
  it("reads the request before any setting, so Next.js never prerenders it into a fixed answer", async () => {
    const order: string[] = [];
    const request = new Request("https://khaled.example/api/cron/nightly");
    const headers = request.headers;
    Object.defineProperty(request, "headers", {
      get: () => {
        order.push("request headers");
        return headers;
      },
    });

    await createCronHandler({}, () => {
      order.push("settings");
      return "s3cret";
    })(request);

    expect(order[0]).toBe("request headers");
  });
});
