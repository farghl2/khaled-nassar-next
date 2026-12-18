"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, CheckCheck, Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { apiErrorOf } from "@/shared/lib/api-error";
import { useProofreadingRequest, useUpdateProofreadingRequest } from "../hooks/use-requests";
import { inboxTime } from "../lib/format";
import { ReplyButtons } from "./reply-buttons";
import { RequestDeleteCard, SampleRow } from "./request-parts";

/**
 * One proofreading request (spec 10 §8): opening it marks it read; the book's details, reply buttons, the
 * sample's download (a 5-minute link, logged); Mark unread / replied / Archive; Delete in a danger card.
 */
export function RequestView({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data: request, isPending, error } = useProofreadingRequest(id);
  const update = useUpdateProofreadingRequest(id);
  const marked = useRef(false);

  useEffect(() => {
    if (request && request.status === "unread" && !marked.current) {
      marked.current = true;
      update.mutate({ status: "read" });
    }
  }, [request, update]);

  useEffect(() => {
    if (error && apiErrorOf(error).code === "PROOFREADING_REQUEST_NOT_FOUND") {
      toast.error(t("proofreadingRequests.errors.notFound"));
      router.replace("/dashboard/inbox/requests");
    }
  }, [error, router, t]);

  if (isPending) return <Skeleton className="h-64 w-full rounded-xl" aria-busy="true" />;
  if (!request) return <p className="text-muted-foreground">{t("contactMessages.list.loadError")}</p>;

  const archived = request.status === "archived";
  const facts: [string, string | null][] = [
    [t("proofreadingRequests.bookLanguage"), t(`works.filters.${request.bookLanguage}`)],
    [t("proofreadingRequests.kinds"), request.kinds.map((kind) => t(`works.kinds.${kind}`)).join(" · ")],
    [t("proofreadingRequests.wordCount"), request.wordCount ? new Intl.NumberFormat(i18n.language === "ar" ? "ar-KW-u-nu-latn" : "en-GB").format(request.wordCount) : null],
    [t("proofreadingRequests.deadline"), request.deadline],
  ];
  return (
    <div className="flex flex-col gap-4 pb-20 md:pb-0">
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg font-bold">{request.name}</h2>
          {request.suspectedSpam ? <Badge variant="secondary">{t("contactMessages.segments.spam")}</Badge> : null}
          <time dateTime={request.createdAt} className="ms-auto text-sm text-muted-foreground">
            {inboxTime(request.createdAt, i18n.language)}
          </time>
        </div>
        <p dir="ltr" className="self-start font-mono text-sm">
          {request.contact}
        </p>
        <h3 className="font-semibold" dir="auto">
          {request.bookTitle}
        </h3>
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          {facts
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
        {request.note ? (
          <p className="whitespace-pre-wrap break-words" dir="auto">
            {request.note}
          </p>
        ) : null}
        <SampleRow request={request} />
        <ReplyButtons links={request.replyLinks} />
      </section>

      <div className="fixed inset-x-0 bottom-16 z-10 flex flex-wrap gap-2 border-t border-border bg-card p-3 md:static md:rounded-xl md:border">
        <Button variant="outline" className="min-h-11" disabled={update.isPending} onClick={() => update.mutate({ status: "unread" })}>
          <Mail className="size-4" aria-hidden />
          {t("contactMessages.actions.markUnread")}
        </Button>
        <Button variant="outline" className="min-h-11" disabled={update.isPending} aria-pressed={Boolean(request.repliedAt)} onClick={() => update.mutate({ replied: !request.repliedAt })}>
          <CheckCheck className="size-4" aria-hidden />
          {request.repliedAt ? t("contactMessages.actions.notReplied") : t("contactMessages.actions.markReplied")}
        </Button>
        <Button variant="outline" className="min-h-11" disabled={update.isPending} onClick={() => update.mutate({ status: archived ? "read" : "archived" })}>
          {archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
          {archived ? t("contactMessages.actions.restore") : t("contactMessages.actions.archive")}
        </Button>
      </div>
      <RequestDeleteCard id={id} />
    </div>
  );
}
