/**
 * Browser-safe password policy & generator matching server/modules/access/domain/password-policy.ts.
 * Uses Web Crypto (crypto.getRandomValues) so generated passwords never travel from the server.
 */
const PASSWORD_ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789-_!@#%";

const COMMON_PASSWORDS = new Set([
  "1234567890", "0987654321", "12345678910", "123456789a", "1q2w3e4r5t", "1qaz2wsx3edc", "qwertyuiop",
  "asdfghjkl;", "zxcvbnm123", "password12", "password123", "password1234", "passw0rd123", "iloveyou12",
  "qwerty1234", "qwerty12345", "abcdefghij", "abc1234567", "letmein123", "welcome123", "admin12345",
  "administrator", "football123", "baseball123", "sunshine12", "princess12", "kuwait1234", "kuwait12345",
  "q1w2e3r4t5", "1234qwerty", "11111111111", "mypassword", "mypassword1", "changeme123", "khaled12345",
]);

export type PasswordStrengthLevel = "empty" | "weak" | "fair" | "strong";

export function generateStrongPassword(length = 16): string {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => PASSWORD_ALPHABET[value % PASSWORD_ALPHABET.length]).join("");
}

export function evaluatePasswordStrength(password: string, email = ""): {
  level: PasswordStrengthLevel;
  score: number;
  problems: ("too_short" | "too_long" | "too_common" | "contains_email")[];
} {
  if (!password) return { level: "empty", score: 0, problems: [] };

  const problems: ("too_short" | "too_long" | "too_common" | "contains_email")[] = [];
  if (password.length < 10) problems.push("too_short");
  if (password.length > 128) problems.push("too_long");

  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower) || /^(.)\1+$/.test(lower) || isDigitRun(lower)) {
    problems.push("too_common");
  }

  const emailLower = email.trim().toLowerCase();
  const namePart = emailLower.split("@")[0] ?? "";
  if (emailLower && (lower.includes(emailLower) || (namePart.length >= 4 && lower.includes(namePart)))) {
    problems.push("contains_email");
  }

  if (problems.length > 0) return { level: "weak", score: 1, problems };

  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/\d/.test(password)) classes += 1;
  if (/[^a-zA-Z0-9]/.test(password)) classes += 1;

  if (password.length >= 14 && classes >= 3) return { level: "strong", score: 3, problems: [] };
  return { level: "fair", score: 2, problems: [] };
}

function isDigitRun(value: string): boolean {
  if (!/^\d+$/.test(value)) return false;
  const steps = [...value].slice(1).map((digit, index) => (Number(digit) - Number(value[index]) + 10) % 10);
  return steps.every((step) => step === 1) || steps.every((step) => step === 9);
}
