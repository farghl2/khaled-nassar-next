import "dotenv/config";
import { createPublicKey, createVerify, generateKeyPairSync, randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AesGcmSecretBox } from "@/server/platform/crypto/aes-gcm-secret-box";
import { deriveAuthKey } from "@/server/platform/crypto/derive-key";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { GoogleKeyVault } from "../../application/google.use-cases";
import { FetchGoogleApis, googleHostsAt } from "../fetch-google-apis";
import { PrismaSiteSecretStore } from "../prisma-site-secret-store";

/**
 * Spec 08 §9 integration: the service account JWT signed with a throwaway key is accepted by a local
 * stand-in that checks the signature with the public key; the key round-trips through site_secret sealed.
 */
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const credentials = { clientEmail: "site@project.iam.gserviceaccount.com", privateKey, projectId: "project" };

describe("Google REST client against a local server", () => {
  let server: Server;
  let base = "";
  const seen: { assertionValid: boolean; claims: Record<string, unknown> }[] = [];

  beforeAll(async () => {
    server = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk: Buffer) => (body += chunk.toString()));
      request.on("end", () => {
        const send = (status: number, json: unknown) => {
          response.writeHead(status, { "content-type": "application/json" });
          response.end(JSON.stringify(json));
        };
        if (request.url === "/token") {
          const assertion = new URLSearchParams(body).get("assertion") ?? "";
          const [header = "", claims = "", signature = ""] = assertion.split(".");
          const assertionValid = createVerify("RSA-SHA256").update(`${header}.${claims}`).verify(createPublicKey(publicKey), Buffer.from(signature, "base64url"));
          seen.push({ assertionValid, claims: JSON.parse(Buffer.from(claims, "base64url").toString()) as Record<string, unknown> });
          return assertionValid ? send(200, { access_token: "local-token", expires_in: 3600 }) : send(400, { error: "invalid_grant" });
        }
        if (request.headers.authorization !== "Bearer local-token") return send(401, {});
        if (request.url?.startsWith("/searchconsole/webmasters/v3/sites/")) return send(200, { permissionLevel: "siteOwner" });
        return send(403, { error: { status: "PERMISSION_DENIED", message: "User does not have sufficient permissions for this property." } });
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it("signs an RS256 assertion the public key verifies, with the service account as issuer and the token URL as audience", async () => {
    const apis = new FetchGoogleApis(googleHostsAt(base));
    expect(await apis.getSearchConsoleSite(credentials, "sc-domain:example.com")).toEqual({ code: "ok", permissionLevel: "siteOwner" });
    expect(await apis.runReport(credentials, "412345678")).toBe("no_access");
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ assertionValid: true, claims: { iss: credentials.clientEmail, aud: `${base}/token` } });
  });

  it("is refused with another key", async () => {
    const other = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    const apis = new FetchGoogleApis(googleHostsAt(base));
    expect(await apis.runReport({ ...credentials, privateKey: other.privateKey }, "412345678")).toBe("key_invalid");
  });
});

describe("site_secret sealed with AesGcmSecretBox (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const secrets = new PrismaSiteSecretStore(prisma);
  const key = `google_service_account_test_${randomBytes(4).toString("hex")}`;

  afterAll(async () => {
    await prisma.siteSecret.deleteMany({ where: { key } });
    await prisma.$disconnect();
  });

  it("stores the key sealed and opens it again; the row never holds the private key in clear", async () => {
    const owner = await prisma.appUser.findFirst({ select: { id: true } });
    const box = new AesGcmSecretBox(deriveAuthKey(randomBytes(32).toString("base64"), "google-service-account"));
    const vault = new GoogleKeyVault(secrets, box);
    const sealed = vault.seal(credentials);
    await secrets.put(key, { ciphertext: sealed, publicInfo: { clientEmail: credentials.clientEmail, projectId: "project", fingerprint: "abcdef012345", addedAt: "2026-12-12T10:00:00.000Z" }, updatedBy: owner?.id ?? (null as unknown as string) });
    const row = await prisma.siteSecret.findUniqueOrThrow({ where: { key } });
    expect(Buffer.from(row.ciphertext).toString()).not.toContain("PRIVATE KEY");
    const stored = await secrets.get(key);
    expect(stored?.publicInfo.fingerprint).toBe("abcdef012345");
    expect(JSON.parse(box.open(stored!.ciphertext))).toEqual(credentials);
    await secrets.delete(key);
    expect(await secrets.get(key)).toBeNull();
  });
});
