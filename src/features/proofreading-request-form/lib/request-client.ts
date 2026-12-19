import { sampleContentType } from "./sample-file";

/**
 * The request form's calls (spec 10 §2.1, §2.2): plain `fetch` and one XHR for upload progress, no zod or
 * axios in the reader's browser. The ticket is fetched once, on first focus; it also lets the sample upload.
 * A FORM_EXPIRED answer gets one new ticket and one retry.
 */
export type RequestPayload = {
  name: string;
  contact: string;
  bookTitle: string;
  bookLanguage: "ar" | "en";
  kinds: string[];
  wordCount: number | null;
  deadline: string | null;
  note: string | null;
  language: "ar" | "en";
  website: string;
};

export type SampleRef = { uploadId: string; uploadToken: string };
export type SendOutcome = { kind: "sent" } | { kind: "rate_limited" } | { kind: "invalid"; fields: string[] } | { kind: "sample_invalid" } | { kind: "failed" };
export type UploadOutcome = { kind: "uploaded"; sample: SampleRef } | { kind: "rejected"; reason: "type" | "size" } | { kind: "rate_limited" } | { kind: "failed" };

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
/** PUTs the file to the presigned URL, reporting progress from 0 to 1; resolves to the HTTP status. */
export type PutFile = (url: string, headers: Record<string, string>, file: Blob, onProgress: (share: number) => void) => Promise<number>;

const TICKET_URL = "/api/public/forms/ticket?form=proofreading";
const UPLOAD_URL = "/api/public/proofreading-requests/sample-uploads";
const SEND_URL = "/api/public/proofreading-requests";

async function errorOf(response: Response): Promise<{ code?: string; fields: string[] }> {
  try {
    const body = (await response.json()) as { error?: { code?: string; fieldErrors?: Record<string, string[]> } };
    return { code: body.error?.code, fields: Object.keys(body.error?.fieldErrors ?? {}) };
  } catch {
    return { fields: [] };
  }
}

export const xhrPut: PutFile = (url, headers, file, onProgress) =>
  new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    // The browser sets Content-Length itself; only the type is ours to send.
    if (headers["Content-Type"]) xhr.setRequestHeader("Content-Type", headers["Content-Type"]);
    xhr.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
    xhr.onload = () => resolve(xhr.status);
    xhr.onerror = () => resolve(0);
    xhr.send(file);
  });

export function createRequestClient(fetchImpl: Fetch = (input, init) => fetch(input, init), putFile: PutFile = xhrPut) {
  let pending: Promise<string> | null = null;

  async function fetchTicket(): Promise<string> {
    try {
      const response = await fetchImpl(TICKET_URL, { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) return "";
      return ((await response.json()) as { data?: { ticket?: string } }).data?.ticket ?? "";
    } catch {
      return "";
    }
  }

  const ticket = () => (pending ??= fetchTicket());
  const postJson = async (url: string, body: unknown) =>
    fetchImpl(url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  /** Posts with the ticket; asks for a new one once when the old one expired. */
  async function withTicket(url: string, body: Record<string, unknown>): Promise<Response> {
    let response = await postJson(url, { ...body, ticket: await ticket() });
    if (response.status === 422 && (await errorOf(response.clone())).code === "FORM_EXPIRED") {
      pending = null;
      response = await postJson(url, { ...body, ticket: await ticket() });
    }
    return response;
  }

  return {
    prepare(): void {
      void ticket();
    },

    async upload(file: File, onProgress: (share: number) => void): Promise<UploadOutcome> {
      try {
        const response = await withTicket(UPLOAD_URL, { fileName: file.name, contentType: sampleContentType(file) ?? file.type, bytes: file.size });
        if (response.status === 429) return { kind: "rate_limited" };
        if (!response.ok) {
          const { code } = await errorOf(response);
          if (code === "MEDIA_TOO_LARGE") return { kind: "rejected", reason: "size" };
          if (code === "MEDIA_TYPE_NOT_ALLOWED" || code === "VALIDATION_FAILED") return { kind: "rejected", reason: "type" };
          return { kind: "failed" };
        }
        const { data } = (await response.json()) as { data: { uploadId: string; uploadUrl: string; headers: Record<string, string>; uploadToken: string } };
        const status = await putFile(data.uploadUrl, data.headers, file, onProgress);
        return status >= 200 && status < 300 ? { kind: "uploaded", sample: { uploadId: data.uploadId, uploadToken: data.uploadToken } } : { kind: "failed" };
      } catch {
        return { kind: "failed" };
      }
    },

    async send(payload: RequestPayload, sample: SampleRef | null): Promise<SendOutcome> {
      try {
        const response = await withTicket(SEND_URL, { ...payload, sample });
        if (response.ok) {
          pending = null;
          return { kind: "sent" };
        }
        if (response.status === 429) return { kind: "rate_limited" };
        const { code, fields } = await errorOf(response);
        if (code === "SAMPLE_UPLOAD_INVALID") return { kind: "sample_invalid" };
        if (code === "VALIDATION_FAILED") return { kind: "invalid", fields };
        return { kind: "failed" };
      } catch {
        return { kind: "failed" };
      }
    },
  };
}

export type RequestClient = ReturnType<typeof createRequestClient>;
