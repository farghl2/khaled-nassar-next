import { GoogleKeyInvalidError } from "./site-settings-errors";

/** What the site keeps from a service account key file (spec 08 §4, SaveGoogleKey step 1). */
export type ServiceAccountKey = { clientEmail: string; privateKey: string; projectId: string };

const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

/**
 * Reads the key file's text: JSON with `type: "service_account"`, a client email, a PEM private key and
 * a project id. Anything else is `GoogleKeyInvalid`; the message never echoes the file.
 */
export function parseServiceAccountKey(text: string): ServiceAccountKey {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new GoogleKeyInvalidError();
  }
  if (typeof json !== "object" || json === null) throw new GoogleKeyInvalidError();
  const file = json as Record<string, unknown>;
  if (file.type !== "service_account" || !isText(file.client_email) || !isText(file.private_key) || !isText(file.project_id)) throw new GoogleKeyInvalidError();
  if (!/^[^@\s]+@[^@\s]+\.iam\.gserviceaccount\.com$/.test(file.client_email) && !/^[^@\s]+@[^@\s]+$/.test(file.client_email)) throw new GoogleKeyInvalidError();
  if (!file.private_key.includes("-----BEGIN PRIVATE KEY-----")) throw new GoogleKeyInvalidError();
  return { clientEmail: file.client_email.trim(), privateKey: file.private_key, projectId: file.project_id.trim() };
}
