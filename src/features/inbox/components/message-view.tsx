"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, CheckCheck, Mail, Search, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { apiErrorOf } from "@/shared/lib/api-error";
import { useContactMessage, useDeleteContactMessage, useUpdateContactMessage } from "../hooks/use-inbox";
import { inboxTime } from "../lib/format";
import { ReplyButtons } from "./reply-buttons";

/**
 * One contact message (spec 09 §8): opening it marks it read (optimistic); reply buttons; Mark unread,
 * Mark as replied, Archive / Restore; for a data deletion request, "Find this reader's data" (owner) and
 * "Mark done"; Delete in a danger card.
 */
export function MessageView({ id, isOwner }: { id: string; isOwner: boolean }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data: message, isPending, error } = useContactMessage(id);
  const update = useUpdateContactMessage(id);
  const marked = useRef(false);

  useEffect(() => {
    if (message && message.status === "unread" && !marked.current) {
      marked.current = true;
      update.mutate({ status: "read" });
    }
  }, [message, update]);

  useEffect(() => {
    if (error && apiErrorOf(error).code === "CONTACT_MESSAGE_NOT_FOUND") {
      toast.error(t("contactMessages.errors.notFound"));
      router.replace("/dashboard/inbox/messages");
    }
  }, [error, router, t]);

  if (isPending) return <Skeleton className="h-64 w-full rounded-xl" aria-busy="true" />;
  if (!message) return <p className="text-muted-foreground">{t("contactMessages.list.loadError")}</p>;

  const archived = message.status === "archived";
  const deletion = message.type === "data_deletion";
  return (
    <div className="flex flex-col gap-4 pb-20 md:pb-0">
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg font-bold">{message.name}</h2>
          <Badge variant={deletion ? "destructive" : "outline"}>{t(`contactMessages.types.${message.type}`)}</Badge>
          {message.suspectedSpam ? <Badge variant="secondary">{t("contactMessages.segments.spam")}</Badge> : null}
          <time dateTime={message.createdAt} className="ms-auto text-sm text-muted-foreground">
            {inboxTime(message.createdAt, i18n.language)}
          </time>
        </div>
        <p dir="ltr" className="self-start font-mono text-sm">
          {message.contact}
        </p>
        <p className="whitespace-pre-wrap break-words" dir="auto">
          {message.message}
        </p>
        <ReplyButtons links={message.replyLinks} />
      </section>

      <div className="fixed inset-x-0 bottom-16 z-10 flex flex-wrap gap-2 border-t border-border bg-card p-3 md:static md:rounded-xl md:border">
        <Button variant="outline" className="min-h-11" disabled={update.isPending} onClick={() => update.mutate({ status: "unread" })}>
          <Mail className="size-4" aria-hidden />
          {t("contactMessages.actions.markUnread")}
        </Button>
        <Button variant="outline" className="min-h-11" disabled={update.isPending} aria-pressed={Boolean(message.repliedAt)} onClick={() => update.mutate({ replied: !message.repliedAt })}>
          <CheckCheck className="size-4" aria-hidden />
          {message.repliedAt ? t("contactMessages.actions.notReplied") : t("contactMessages.actions.markReplied")}
        </Button>
        <Button variant="outline" className="min-h-11" disabled={update.isPending} onClick={() => update.mutate({ status: archived ? "read" : "archived" })}>
          {archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
          {archived ? t("contactMessages.actions.restore") : t("contactMessages.actions.archive")}
        </Button>
      </div>

      {deletion ? (
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="deletion-title">
          <h2 id="deletion-title" className="font-semibold">
            {t("contactMessages.deletion.title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("contactMessages.deletion.text")}</p>
          <div className="flex flex-wrap gap-2">
            {isOwner ? (
              <Button asChild className="min-h-11">
                <Link href={`/dashboard/readers/data?${new URLSearchParams({ q: message.contact, requestId: message.id }).toString()}`}>
                  <Search className="size-4" aria-hidden />
                  {t("contactMessages.deletion.find")}
                </Link>
              </Button>
            ) : null}
            {!archived ? (
              <Button variant="outline" className="min-h-11" disabled={update.isPending} onClick={() => update.mutate({ status: "archived" })}>
                {t("contactMessages.deletion.done")}
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}

      <DeleteCard id={id} />
    </div>
  );
}

function DeleteCard({ id }: { id: string }) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteContactMessage(id);
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-card p-4" aria-labelledby="message-danger-title">
      <h2 id="message-danger-title" className="font-semibold text-destructive">
        {t("contactMessages.danger.title")}
      </h2>
      <p className="text-sm text-muted-foreground">{confirming ? t("contactMessages.danger.confirmText") : t("contactMessages.danger.text")}</p>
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
