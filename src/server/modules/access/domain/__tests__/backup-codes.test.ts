import { BACKUP_CODE_ALPHABET, generateBackupCodes, normalizeBackupCode } from "../backup-codes";

describe("backup codes (A-AUTH-01)", () => {
  it("makes ten different codes like abcd-efgh", () => {
    const codes = generateBackupCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const code of codes) expect(code).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/);
  });

  it("uses no look-alike characters", () => {
    for (const lookAlike of ["0", "o", "1", "l", "i"]) expect(BACKUP_CODE_ALPHABET).not.toContain(lookAlike);
  });

  it("reads a code however it was typed", () => {
    expect(normalizeBackupCode(" ABCD-efgh ")).toBe("abcdefgh");
    expect(normalizeBackupCode("abcd efgh")).toBe("abcdefgh");
  });
});
