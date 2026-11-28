import { checkPassword, generateStrongPassword, PASSWORD_ALPHABET } from "../password-policy";

describe("password policy (A-USER-01)", () => {
  it("accepts a long, uncommon password", () => {
    expect(checkPassword("Bahar-Gulf-2026!", "sara@example.com")).toEqual([]);
  });

  it("refuses fewer than 10 characters", () => {
    expect(checkPassword("Short-123", "sara@example.com")).toContain("too_short");
  });

  it("refuses more than 128 characters", () => {
    expect(checkPassword("a".repeat(100) + "B1-".repeat(10), "sara@example.com")).toContain("too_long");
  });

  it.each(["1234567890", "password123", "qwertyuiop", "aaaaaaaaaaaa", "0987654321"])("refuses a common or predictable password: %s", (password) => {
    expect(checkPassword(password, "sara@example.com")).toContain("too_common");
  });

  it("refuses the email address or its name part", () => {
    expect(checkPassword("sara@example.com", "sara@example.com")).toContain("contains_email");
    expect(checkPassword("SaraSara2026", "sarasara2026@example.com")).toContain("contains_email");
  });

  it("generates 16 characters from an alphabet without look-alike characters", () => {
    const password = generateStrongPassword();
    expect(password).toHaveLength(16);
    for (const char of password) expect(PASSWORD_ALPHABET).toContain(char);
    for (const lookAlike of ["0", "O", "1", "l", "I"]) expect(PASSWORD_ALPHABET).not.toContain(lookAlike);
  });

  it("generates passwords the policy accepts, and different every time", () => {
    const made = new Set(Array.from({ length: 20 }, () => generateStrongPassword()));
    expect(made.size).toBe(20);
    for (const password of made) expect(checkPassword(password, "sara@example.com")).toEqual([]);
  });
});
