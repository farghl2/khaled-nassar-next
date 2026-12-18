import { MessageCircle } from "lucide-react";
import type { TFunction } from "i18next";
import { READER_EVENT_ATTRIBUTE, readerEventAttribute } from "@/shared/lib/reader-events";

/** "Follow me on WhatsApp" with the channel from the Social settings (spec 06 §8.3). Nothing without a channel. Sends `whatsapp_join_click` (T-GA-02). */
export function WhatsAppCta({ channel, t }: { channel: string | null; t: TFunction }) {
  if (!channel) return null;
  return (
    <aside aria-labelledby="brief-whatsapp" className="flex flex-col gap-3 rounded-xl bg-primary p-5 text-primary-foreground">
      <h2 id="brief-whatsapp" className="text-lg font-bold">
        {t("brief.whatsapp.title")}
      </h2>
      <p>{t("brief.whatsapp.text")}</p>
      <a
        {...{ [READER_EVENT_ATTRIBUTE]: readerEventAttribute({ name: "whatsapp_join_click", params: { placement: "brief" } }) }}
        href={channel}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-background px-5 font-semibold text-foreground hover:bg-muted"
      >
        <MessageCircle className="size-4" aria-hidden />
        {t("brief.whatsapp.button")}
      </a>
    </aside>
  );
}
