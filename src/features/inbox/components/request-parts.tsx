"use client";

import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { ProofreadingRequestDto } from "@/shared/contracts/proofreading-requests.contract";
import { useDeleteProofreadingRequest, useSampleDownload } from "../hooks/use-requests";

const fileSize = (bytes: number, language: string) => new Intl.NumberFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024));

/** The sample: its name, size and download, or why there is none. */
export function SampleRow({ request }: { request: ProofreadingRequestDto }) {
  const { t, i18n } = useTranslation();
  const download = useSampleDownload(request.id);
  if (request.sample.state === "none") return <p className="text-sm text-muted-foreground">{t("proofreadingRequests.noSample")}</p>;
  if (request.sample.state === "deleted") return <p className="text-sm text-muted-foreground">{t("proofreadingRequests.sampleGone")}</p>;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-3">
      <span className="min-w-0 flex-1 truncate text-sm">
        <bdi>{request.sample.fileName}</bdi> · {t("proofreadingRequests.megabytes", { size: fileSize(request.sample.bytes, i18n.language) })}
      </span>
      <Button variant="outline" className="min-h-11" disabled={download.isPending} onClick={() => download.mutate()}>
        <Download className="size-4" aria-hidden />
        {t("proofreadingRequests.download")}
      </Button>
    </div>
  );
}

/** Delete the request and its sample, after a second press. */
export function RequestDeleteCard({ id }: { id: string }) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteProofreadingRequest(id);
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-card p-4" aria-labelledby="request-danger-title">
      <h2 id="request-danger-title" className="font-semibold text-destructive">
        {t("proofreadingRequests.danger.title")}
      </h2>
      <p className="text-sm text-muted-foreground">{confirming ? t("proofreadingRequests.danger.confirmText") : t("proofreadingRequests.danger.text")}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="destructive" className="min-h-11" disabled={remove.isPending} onClick={() => (confirming ? remove.mutate() : setConfirming(true))}>
          <Trash2 className="size-4" aria-hidden />
          {confirming ? t("contactMessages.danger.confirm") : t("contactMessages.danger.delete")}
        </Button>
        {confirming ? (
          <Button variant="ghost" className="min-h-11" onClick={() => setConfirming(false)}>
            {t("contactMessages.cancel")}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
