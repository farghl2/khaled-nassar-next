/**
 * The contact form's calls (spec 09 §2.6, §2.14): plain `fetch`, no zod or axios in the reader's browser.
 * The ticket is fetched once, on first focus; a FORM_EXPIRED answer gets one new ticket and one retry.
 */
export type ContactPayload = { type: "general" | "tip" | "data_deletion"; name: string; contact: string; message: string; language: "ar" | "en"; website: string };

export type SendOutcome = { kind: "sent" } | { kind: "rate_limited" } | { kind: "invalid"; fields: string[] } | { kind: "failed" };

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

const TICKET_URL = "/api/public/forms/ticket?form=contact";
const SEND_URL = "/api/public/contact-messages";

async function errorCode(response: Response): Promise<{ code?: string; fields: string[] }> {
  try {
    const body = (await response.json()) as { error?: { code?: string; fieldErrors?: Record<string, string[]> } };
    return { code: body.error?.code, fields: Object.keys(body.error?.fieldErrors ?? {}) };
  } catch {
    return { fields: [] };
  }
}

export function createContactClient(fetchImpl: Fetch = (input, init) => fetch(input, init)) {
  let pending: Promise<string> | null = null;

  async function fetchTicket(): Promise<string> {
    try {
      const response = await fetchImpl(TICKET_URL, { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) return "";
      const body = (await response.json()) as { data?: { ticket?: string } };
      return body.data?.ticket ?? "";
    } catch {
      // Sending without a ticket still works for the reader; the server drops it quietly as a bot would be.
      return "";
    }
  }

  const ticket = () => (pending ??= fetchTicket());

  async function post(payload: ContactPayload, value: string): Promise<Response> {
    return fetchImpl(SEND_URL, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, ticket: value }),
    });
  }

  return {
    /** Starts fetching the ticket (on first focus), so it is old enough by the time the reader sends. */
    prepare(): void {
      void ticket();
    },

    async send(payload: ContactPayload): Promise<SendOutcome> {
      try {
        let response = await post(payload, await ticket());
        if (response.status === 422 && (await errorCode(response.clone())).code === "FORM_EXPIRED") {
          pending = null;
          response = await post(payload, await ticket());
        }
        if (response.ok) {
          pending = null;
          return { kind: "sent" };
        }
        if (response.status === 429) return { kind: "rate_limited" };
        const { code, fields } = await errorCode(response);
        if (code === "VALIDATION_FAILED") return { kind: "invalid", fields };
        return { kind: "failed" };
      } catch {
        return { kind: "failed" };
      }
    },
  };
}

export type ContactClient = ReturnType<typeof createContactClient>;
