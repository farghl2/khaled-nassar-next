"use client";

import { useState } from "react";
import { CircleStop } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { useEndLive } from "../hooks/use-live";

/** "End coverage" (danger card): asks once in the page; hides a banner pointing here when ticked (needs `breaking`). */
export function EndCoverageCard({ coverageId, canUseBanner }: { coverageId: string; canUseBanner: boolean }) {
  const { t } = useTranslation();
  const end = useEndLive(coverageId);
  const [hideBanner, setHideBanner] = useState(true);
  const [confirming, setConfirming] = useState(false);

  return (
    <section aria-labelledby="live-end-title" className="flex flex-col gap-3 rounded-lg border border-destructive/40 p-4">
      <h2 id="live-end-title" className="text-base font-semibold text-destructive">
        {t("liveEditor.end.title")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("liveEditor.end.body")}</p>
      {canUseBanner ? (
        <div className="flex min-h-11 items-center gap-3">
          <Checkbox id="live-hide-banner" checked={hideBanner} onCheckedChange={(checked) => setHideBanner(checked === true)} />
          <Label htmlFor="live-hide-banner">{t("liveEditor.end.hideBanner")}</Label>
        </div>
      ) : null}
      {confirming ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-destructive/10 p-2 text-sm">
          {t("liveEditor.end.confirm")}
          <Button type="button" variant="destructive" className="min-h-11" disabled={end.isPending} onClick={() => end.mutate(canUseBanner && hideBanner, { onSettled: () => setConfirming(false) })}>
            {t("liveEditor.end.yes")}
          </Button>
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirming(false)}>
            {t("liveEditor.end.no")}
          </Button>
        </div>
      ) : (
        <Button type="button" variant="destructive" className="min-h-11 self-start" onClick={() => setConfirming(true)}>
          <CircleStop className="size-4" aria-hidden />
          {t("liveEditor.end.submit")}
        </Button>
      )}
    </section>
  );
}
