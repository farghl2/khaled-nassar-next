import { z } from "zod";
import { GOOGLE_CONNECTION_STATES, GOOGLE_KEY_MAX_LENGTH, GOOGLE_RESULT_CODES } from "@/shared/vocabulary/google-connection";
import { integrationsValueContract } from "./site-settings.contract";

/**
 * The Google connection API (spec 08 §5, A-SET-02). No response ever holds the key, its ciphertext or the
 * private key: only the public facts (client email, project, fingerprint).
 */

export const saveGoogleKeyRequestContract = z
  .object({
    /** The service account JSON file's text, read in the browser. */
    key: z.string().min(2).max(GOOGLE_KEY_MAX_LENGTH),
  })
  .meta({ id: "SaveGoogleKeyRequest" });

const code = z.enum(GOOGLE_RESULT_CODES);

export const googleTestResultContract = z
  .object({
    ga4: code,
    customDimensions: z.object({ code, missing: z.array(z.string()) }),
    searchConsole: z.object({ code, permissionLevel: z.string().nullable(), canSubmitSitemaps: z.boolean() }),
    /** GA4 data and Search Console both answered. Missing dimensions don't fail the test. */
    passed: z.boolean(),
    testedAt: z.iso.datetime(),
  })
  .meta({ id: "GoogleTestResult" });
export type GoogleTestResultDto = z.infer<typeof googleTestResultContract>;

export const googleKeyInfoContract = z
  .object({ clientEmail: z.string(), projectId: z.string(), fingerprint: z.string(), addedAt: z.iso.datetime() })
  .meta({ id: "GoogleKeyInfo" });

export const googleConnectionContract = z
  .object({
    status: z.enum(GOOGLE_CONNECTION_STATES),
    ids: integrationsValueContract,
    key: googleKeyInfoContract.nullable(),
    lastTest: googleTestResultContract.nullable(),
    /** Written by spec 11's analytics sync. */
    lastSyncAt: z.iso.datetime().nullable(),
  })
  .meta({ id: "GoogleConnection" });
export type GoogleConnectionDto = z.infer<typeof googleConnectionContract>;
