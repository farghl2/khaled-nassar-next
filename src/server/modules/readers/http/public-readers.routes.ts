import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import { clientIpOf, readPublicJson } from "@/server/platform/http/public-request";
import type { PublicFormGuard } from "@/server/platform/public-forms";
import { formTicketQueryContract } from "@/shared/contracts/public-forms.contract";
import { sendContactMessageRequestContract } from "@/shared/contracts/readers.contract";
import type { SendContactMessage } from "../application/send-contact-message.use-case";

/** Public routes of spec 09 §5: no session, never cached; writes check the Origin, JSON only, rate-limited (§3.6). */

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/public/forms/ticket?form=contact: a ticket the form sends back with the submission. */
export function createFormTicketHandler(getGuard: () => PublicFormGuard) {
  return async (request: Request): Promise<Response> =>
    handleRoute(async () => {
      const { form } = formTicketQueryContract.parse(Object.fromEntries(new URL(request.url).searchParams));
      return jsonOk(await getGuard().issueTicket(form, { ip: clientIpOf(request) }), { headers: NO_STORE });
    });
}

/**
 * POST /api/public/contact-messages: 202 `{ received: true }`, whether the message was saved or silently
 * dropped (F-R09). Checks run in the order of §3.6: Origin, JSON and size, rate limit, contract, the rest.
 */
export function createSendContactMessageHandler(getUseCase: () => SendContactMessage) {
  return async (request: Request): Promise<Response> =>
    handleRoute(async () => {
      const body = await readPublicJson(request);
      const client = { ip: clientIpOf(request) };
      const useCase = getUseCase();
      await useCase.limit(client);
      const input = sendContactMessageRequestContract.parse(body);
      return jsonOk(await useCase.execute({ ...input, client }), { status: 202, headers: NO_STORE });
    }, request);
}
