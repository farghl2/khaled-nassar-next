import { redactSecrets } from "../redact-secrets";

describe("redactSecrets (no secret ever reaches the audit log)", () => {
  it("replaces values whose key names a secret", () => {
    expect(
      redactSecrets({ password: "Hunter2-long", newPassword: "x", passwordHash: "$argon2", token: "t", twoFactorSecret: "s", backupCodes: ["a"], otp: "123456" }),
    ).toEqual({
      password: "[redacted]",
      newPassword: "[redacted]",
      passwordHash: "[redacted]",
      token: "[redacted]",
      twoFactorSecret: "[redacted]",
      backupCodes: "[redacted]",
      otp: "[redacted]",
    });
  });

  it("looks inside nested objects and arrays", () => {
    expect(redactSecrets({ changes: [{ field: "role", after: "editor" }, { sessionToken: "abc" }] })).toEqual({
      changes: [{ field: "role", after: "editor" }, { sessionToken: "[redacted]" }],
    });
  });

  it("keeps ordinary details as they are", () => {
    const details = { roleBefore: "writer", roleAfter: "editor", count: 3, ok: true, at: null };
    expect(redactSecrets(details)).toEqual(details);
  });

  it("doesn't change the object it was given", () => {
    const details = { password: "secret-value" };
    redactSecrets(details);
    expect(details.password).toBe("secret-value");
  });
});
