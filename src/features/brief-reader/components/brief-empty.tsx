import { Sunrise } from "lucide-react";
import { createI18n } from "@/shared/i18n/create-i18n";
import type { BriefLanguage } from "../types/brief-reader.types";
import { WhatsAppCta } from "./whatsapp-cta";

/** `/{lang}/brief` before the first brief in the language (spec 06 §8.3): what it is, and the WhatsApp channel. */
export function BriefEmpty({ language, whatsappChannel }: { language: BriefLanguage; whatsappChannel: string | null }) {
  const { t } = createI18n(language);
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
          <Sunrise className="size-4" aria-hidden />
          {t("brief.label")}
        </span>
        <h1 className="font-display text-3xl leading-tight font-bold sm:text-4xl">{t("brief.title")}</h1>
        <p className="text-muted-foreground">{t("brief.intro")}</p>
      </header>
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border p-8 text-center">
        <Sunrise className="size-10 text-muted-foreground" aria-hidden />
        <p className="font-semibold">{t("brief.empty.title")}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{t("brief.empty.text")}</p>
      </div>
      <WhatsAppCta channel={whatsappChannel} t={t} />
    </div>
  );
}
