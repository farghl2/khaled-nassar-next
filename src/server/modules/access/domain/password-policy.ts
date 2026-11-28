import { randomInt } from "node:crypto";

/**
 * Password rules (A-USER-01, ADR 007): 10 to 128 characters, not common or predictable,
 * not the email address. The same rules run in the browser for the strength hint.
 */
export type PasswordProblem = "too_short" | "too_long" | "too_common" | "contains_email";

export const PASSWORD_LENGTH = { min: 10, max: 128 } as const;

/** Common passwords of 10+ characters (shorter ones already fail the length rule). */
const COMMON_PASSWORDS = new Set([
  "1234567890", "0987654321", "12345678910", "123456789a", "1q2w3e4r5t", "1qaz2wsx3edc", "qwertyuiop",
  "asdfghjkl;", "zxcvbnm123", "password12", "password123", "password1234", "passw0rd123", "iloveyou12",
  "qwerty1234", "qwerty12345", "abcdefghij", "abc1234567", "letmein123", "welcome123", "admin12345",
  "administrator", "football123", "baseball123", "sunshine12", "princess12", "kuwait1234", "kuwait12345",
  "q1w2e3r4t5", "1234qwerty", "11111111111", "mypassword", "mypassword1", "changeme123", "khaled12345",
]);

export function checkPassword(password: string, email: string): PasswordProblem[] {
  const problems: PasswordProblem[] = [];
  if (password.length < PASSWORD_LENGTH.min) problems.push("too_short");
  if (password.length > PASSWORD_LENGTH.max) problems.push("too_long");

  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower) || isOneRepeatedCharacter(lower) || isDigitRun(lower)) problems.push("too_common");

  const emailLower = email.toLowerCase();
  const namePart = emailLower.split("@")[0] ?? "";
  if (lower.includes(emailLower) || (namePart.length >= 4 && lower.includes(namePart))) problems.push("contains_email");

  return problems;
}

function isOneRepeatedCharacter(value: string): boolean {
  return /^(.)\1+$/.test(value);
}

/** 1234567890 or 9876543210 style runs. */
function isDigitRun(value: string): boolean {
  if (!/^\d+$/.test(value)) return false;
  const steps = [...value].slice(1).map((digit, index) => (Number(digit) - Number(value[index]) + 10) % 10);
  return steps.every((step) => step === 1) || steps.every((step) => step === 9);
}

/** No 0/O, 1/l/I, so a password read aloud or copied by hand stays correct. */
export const PASSWORD_ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789-_!@#%";

export function generateStrongPassword(length = 16): string {
  return Array.from({ length }, () => PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)]).join("");
}
