import { z } from "zod";

/** Public form tickets (spec 09 §3.6 check 5). The browser imports only the types: no zod on public pages. */

export const formTicketQueryContract = z.object({ form: z.enum(["contact", "proofreading"]) });

export const formTicketContract = z.object({ ticket: z.string(), expiresAt: z.iso.datetime() }).meta({ id: "FormTicket" });

export type PublicFormName = z.infer<typeof formTicketQueryContract>["form"];
export type FormTicketDto = z.infer<typeof formTicketContract>;
