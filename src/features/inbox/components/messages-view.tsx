"use client";

import Link from "next/link";
import { useState } from "react";
import { Archive, CheckCheck, ChevronLeft, ChevronRight, Inbox, MailOpen, RotateCw, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SegmentedControl } from "@/shared/components/common/segmented-control";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { CONTACT_MESSAGE_TYPES, type ContactMessageListItemDto } from "@/shared/contracts/readers.contract";
import { cn } from "@/shared/utils/cn";
import { MESSAGE_SEGMENTS, useBulkContactMessages, useContactMessages, useMessageFilters, type MessageSegment } from "../hooks/use-inbox";
import { inboxTime } from "../lib/format";

/** The messages list (spec 09 §8): segments, type chips, search, bulk "Mark read" / "Archive"; rows are cards on phones. */
export function MessagesView() {
  const { t } = useTranslation();
  const filters = useMessageFilters();
  const { data, isPending, isError, refetch } = useContactMessages(filters.query);
  const bulk = useBulkContactMessages();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const pages = data ? Math.max(1, Math.ceil(data.meta.total / data.meta.pageSize)) : 1;
  const visible = new Set(data?.items.map((item) => item.id) ?? []);
  const chosen = [...selected].filter((id) => visible.has(id));

  const toggle = (id: string, on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const runBulk = (action: "read" | "archive") => bulk.mutate({ ids: chosen, action }, { onSuccess: () => setSelected(new Set()) });

  let body;
  if (isPending)
    body = (
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full rounded-lg" />
        ))}
      </div>
    );
  else if (isError)
    body = (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <p>{t("contactMessages.list.loadError")}</p>
        <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
          <RotateCw className="size-4" aria-hidden />
          {t("contactMessages.retry")}
        </Button>
      </div>
    );
  else if (data.items.length === 0)
    body = (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border bg-card p-10 text-center">
        <Inbox className="size-10 text-muted-foreground" aria-hidden />
        <p className="max-w-sm text-muted-foreground">{filters.filtered ? t("contactMessages.list.noResults") : t("contactMessages.list.empty")}</p>
        {filters.filtered ? (
          <Button variant="outline" className="min-h-11" onClick={filters.clear}>
            {t("contactMessages.list.clearFilters")}
          </Button>
        ) : null}
      </div>
    );
  else
    body = (
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {data.items.map((message) => (
          <MessageRow key={message.id} message={message} checked={selected.has(message.id)} onCheck={(on) => toggle(message.id, on)} />
        ))}
      </ul>
    );

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl<MessageSegment>
        label={t("contactMessages.list.segmentsLabel")}
        options={MESSAGE_SEGMENTS.map((value) => ({ value, label: t(`contactMessages.segments.${value}`) }))}
        value={filters.segment}
        onChange={filters.setSegment}
        className="self-start"
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={filters.raw.q} onChange={(event) => filters.setSearch(event.target.value)} placeholder={t("contactMessages.list.search")} aria-label={t("contactMessages.list.search")} className="min-h-11 ps-9" />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("contactMessages.list.typeLabel")}>
          {(["", ...CONTACT_MESSAGE_TYPES] as const).map((type) => (
            <button
              key={type || "all"}
              type="button"
              aria-pressed={(filters.type ?? "") === type}
              onClick={() => filters.setType(type)}
              className="min-h-11 rounded-full border px-4 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary"
            >
              {type ? t(`contactMessages.types.${type}`) : t("contactMessages.list.allTypes")}
            </button>
          ))}
        </div>
      </div>
      {chosen.length > 0 ? (
        <div className="sticky bottom-16 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-sm md:static md:shadow-none" role="region" aria-label={t("contactMessages.list.bulkLabel")}>
          <span className="text-sm font-semibold">{t("contactMessages.list.selected", { count: chosen.length })}</span>
          <Button variant="outline" className="min-h-11" disabled={bulk.isPending} onClick={() => runBulk("read")}>
            <CheckCheck className="size-4" aria-hidden />
            {t("contactMessages.actions.markRead")}
          </Button>
          <Button variant="outline" className="min-h-11" disabled={bulk.isPending} onClick={() => runBulk("archive")}>
            <Archive className="size-4" aria-hidden />
            {t("contactMessages.actions.archive")}
          </Button>
        </div>
      ) : null}
      {body}
      {data && pages > 1 ? (
        <nav className="flex items-center justify-center gap-3" aria-label={t("contactMessages.list.pagination")}>
          <Button variant="outline" size="icon" className="size-11" disabled={filters.query.page === 1} onClick={() => filters.setPage((filters.query.page ?? 1) - 1)} aria-label={t("contactMessages.list.previous")}>
            <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
          </Button>
          <span className="text-sm">{t("contactMessages.list.pageOf", { page: filters.query.page, pages })}</span>
          <Button variant="outline" size="icon" className="size-11" disabled={(filters.query.page ?? 1) >= pages} onClick={() => filters.setPage((filters.query.page ?? 1) + 1)} aria-label={t("contactMessages.list.next")}>
            <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

function MessageRow({ message, checked, onCheck }: { message: ContactMessageListItemDto; checked: boolean; onCheck: (on: boolean) => void }) {
  const { t, i18n } = useTranslation();
  const unread = message.status === "unread";
  return (
    <li className={cn("flex items-start gap-3 p-3", unread && "bg-primary-soft/40")}>
      <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <Checkbox checked={checked} onCheckedChange={(value) => onCheck(value === true)} aria-label={t("contactMessages.list.select", { name: message.name })} />
      </label>
      <Link href={`/dashboard/inbox/messages/${message.id}`} className="flex min-h-11 min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className={cn("truncate", unread ? "font-bold" : "font-semibold")}>{message.name}</span>
          <Badge variant={message.type === "data_deletion" ? "destructive" : "outline"}>{t(`contactMessages.types.${message.type}`)}</Badge>
          {message.repliedAt ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <MailOpen className="size-3.5" aria-hidden />
              {t("contactMessages.replied")}
            </span>
          ) : null}
          <time dateTime={message.createdAt} className="ms-auto text-xs text-muted-foreground">
            {inboxTime(message.createdAt, i18n.language)}
          </time>
        </span>
        <span className="line-clamp-2 text-sm text-muted-foreground">{message.preview}</span>
      </Link>
    </li>
  );
}
