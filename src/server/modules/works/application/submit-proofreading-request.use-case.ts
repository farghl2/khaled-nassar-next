import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { looksLikeSpam, type PublicClient, type PublicFormGuard } from "@/server/platform/public-forms";
import { ProofreadingRequest, type ProofreadingRequestFields } from "../domain/proofreading-request";
import type { ProofreadingRequestRepository } from "../domain/repositories";
import type { PublicUploadStart, RequestAlerts, WorkMedia } from "./ports/works-ports";

/** POST /api/public/proofreading-requests/sample-uploads (spec 10 §2.1, §3.5). */
export class StartSampleUpload {
  constructor(
    private readonly guard: PublicFormGuard,
    private readonly media: WorkMedia,
  ) {}

  async execute(input: { ticket: string; fileName: string; contentType: string; bytes: number; client: PublicClient }): Promise<PublicUploadStart> {
    await this.guard.allowUpload("proofreading", input.client, input.ticket);
    return this.media.startSampleUpload({ fileName: input.fileName, contentType: input.contentType, bytes: input.bytes });
  }
}

export type SubmitProofreadingRequestInput = ProofreadingRequestFields & {
  sample?: { uploadId: string; uploadToken: string } | null;
  ticket: string;
  /** The honeypot field. */
  website: string;
  client: PublicClient;
};

/**
 * POST /api/public/proofreading-requests (R-WORK-03, spec 10 §4). The same answer whether the request was
 * saved or silently dropped. A dropped request never completes its upload: media's nightly clean-up removes it.
 */
export class SubmitProofreadingRequest {
  constructor(
    private readonly guard: PublicFormGuard,
    private readonly requests: ProofreadingRequestRepository,
    private readonly media: WorkMedia,
    private readonly alerts: RequestAlerts,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly ids: IdGenerator,
  ) {}

  limit(client: PublicClient): Promise<void> {
    return this.guard.limit("proofreading", client);
  }

  async execute(input: SubmitProofreadingRequestInput): Promise<{ received: true }> {
    const verdict = await this.guard.check({
      form: "proofreading",
      client: input.client,
      ticket: input.ticket,
      honeypot: input.website,
      duplicateText: [input.contact, input.bookTitle],
    });
    if (verdict.kind === "silent_drop") return { received: true };

    const suspectedSpam = looksLikeSpam(input.note ?? "", input.language);
    const id = this.ids.newId();
    // Built before the upload is completed, so a field error never leaves a file behind.
    const draft = ProofreadingRequest.receive({ id, fields: input, sampleMediaId: null, suspectedSpam, now: this.clock.now() });
    await this.tx.run(async () => {
      const sampleMediaId = input.sample ? await this.media.completeSampleUpload(input.sample) : null;
      const request = ProofreadingRequest.restore({ ...draft.props, sampleMediaId });
      await this.requests.save(request);
    });
    if (!suspectedSpam) {
      try {
        await this.alerts.newProofreadingRequest({ id });
      } catch (error) {
        // The request is saved and the inbox badge shows it; a failed alert must not fail the reader.
        console.error("Staff alert for a new proofreading request failed", error);
      }
    }
    return { received: true };
  }
}
