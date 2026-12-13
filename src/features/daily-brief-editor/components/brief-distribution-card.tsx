"use client";

import { Copy, ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import type { BriefDto } from "@/shared/contracts/brief.contract";

/** Once the brief is out (spec 06 §2.12): copy the WhatsApp text, open the public page. */
export function BriefDistributionCard({ distribution }: { distribution: NonNullable<BriefDto["distribution"]> }) {
  const { t } = useTranslation();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(distribution.whatsappText);
      toast.success(t("briefEditor.distribution.copied"));
    } catch {
      toast.error(t("briefEditor.distribution.copyFailed"));
    }
  };
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="brief-distribution-title">
      <h2 id="brief-distribution-title" className="font-bold">{t("briefEditor.distribution.title")}</h2>
      <pre dir="auto" className="max-h-48 overflow-y-auto rounded-lg bg-muted p-3 font-sans text-sm whitespace-pre-wrap">{distribution.whatsappText}</pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" onClick={() => void copy()}>
          <Copy className="size-4" aria-hidden />
          {t("briefEditor.distribution.copyWhatsapp")}
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <a href={distribution.publicUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="size-4" aria-hidden />
            {t("briefEditor.distribution.openPage")}
          </a>
        </Button>
      </div>
    </section>
  );
}
