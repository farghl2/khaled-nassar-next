import "dotenv/config";
import { createInterface, type Interface } from "node:readline";
import { stdin, stdout } from "node:process";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { serverEnv } from "@/server/platform/config/server-env";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PrismaAuditLog } from "@/server/platform/audit/prisma-audit-log";
import { ApplicationError } from "@/server/platform/errors/application-errors";
import { CreateOwner } from "@/server/modules/access/application/create-owner.use-case";
import { Argon2PasswordHasher } from "@/server/modules/access/infrastructure/argon2-password-hasher";
import { PrismaStaffRepository } from "@/server/modules/access/infrastructure/prisma-staff-repository";

/**
 * `pnpm owner:create`: creates the first owner account. Asks for name, email and password in the
 * terminal; the password is not shown while typing and is never written anywhere but as a hash.
 */
async function main(): Promise<void> {
  const prisma = createPrismaClient(serverEnv().DATABASE_URL);
  const ids = new UuidV7Generator();
  const terminal = createInterface({ input: stdin, output: stdout, terminal: stdin.isTTY });
  const prompt = linePrompter(terminal);
  try {
    const name = await prompt.ask("Owner name: ");
    const email = await prompt.ask("Owner email: ");
    const password = await prompt.ask("Password (10+ characters, not shown): ", { hidden: true });
    const repeat = await prompt.ask("Repeat the password: ", { hidden: true });
    if (password !== repeat) throw new Error("The two passwords don't match.");

    const { id } = await new CreateOwner(new PrismaStaffRepository(prisma), new Argon2PasswordHasher(), new PrismaAuditLog(prisma, ids), ids, new SystemClock()).execute({ name, email, password });
    console.info(`Owner created (${id}). Sign in at /dashboard/sign-in and set up two-step verification.`);
  } catch (error) {
    const detail = error instanceof ApplicationError && error.fieldErrors ? ` ${JSON.stringify(error.fieldErrors)}` : "";
    console.error(`Could not create the owner: ${(error as Error).message}${detail}`);
    process.exitCode = 1;
  } finally {
    terminal.close();
    await prisma.$disconnect();
  }
}

/**
 * Asks questions one line at a time. Works when typed (hidden answers aren't echoed) and when piped,
 * where readline reads every line at once and `question()` would lose the ones that arrive early.
 */
function linePrompter(terminal: Interface) {
  const lines = terminal[Symbol.asyncIterator]();
  const output = terminal as unknown as { _writeToOutput: (text: string) => void };
  const echo = output._writeToOutput.bind(terminal);
  let muted = false;
  output._writeToOutput = (text: string) => {
    if (!muted) echo(text);
  };

  return {
    async ask(question: string, { hidden = false } = {}): Promise<string> {
      stdout.write(question);
      muted = hidden;
      const { value, done } = await lines.next();
      muted = false;
      if (hidden || !stdin.isTTY) stdout.write("\n");
      if (done) throw new Error("No answer was given.");
      return String(value).trim();
    },
  };
}

void main();
