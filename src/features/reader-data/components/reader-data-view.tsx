"use client";

import { useState, type FormEvent } from "react";
import { RotateCw, Search, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { READER_DATA_KINDS, type DeleteReaderDataResultDto, type ReaderDataKindDto, type ReaderDataMatchDto } from "@/shared/contracts/readers.contract";
import { useDeleteReaderData, useReaderDataMatches, useReaderDataSearch } from "../hooks/use-reader-data";

const key = (match: Pick<ReaderDataMatchDto, "kind" | "id">) => `${match.kind}:${match.id}`;

/**
 * "Find and delete reader data" (T-LEGAL-02, spec 09 §8): search by email, phone or name; results grouped
 * by kind with checkboxes; "Delete selected" with an in-page confirmation; then a summary.
 */
export function ReaderDataView() {
  const { t, i18n } = useTranslation();
  const search = useReaderDataSearch();
  const [text, setText] = useState(search.q);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState<DeleteReaderDataResultDto | null>(null);
  const { data: matches, isFetching, isError, refetch } = useReaderDataMatches(search.q, search.requestId);
  const remove = useDeleteReaderData();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSelected(new Set());
    setDeleted(null);
    setConfirming(false);
    search.search(text.trim());
  };
  const toggle = (id: string, on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const chosen = (matches ?? []).filter((match) => selected.has(key(match)));
  const confirmDelete = () =>
    remove.mutate(
      { items: chosen.map(({ kind, id }) => ({ kind, id })), ...(search.requestId ? { requestId: search.requestId } : {}) },
      {
        onSuccess: (result) => {
          setDeleted(result);
          setSelected(new Set());
          setConfirming(false);
        },
      },
    );
  const date = new Intl.DateTimeFormat(i18n.language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { dateStyle: "medium", timeZone: "Asia/Kuwait" });

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submit} className="flex gap-2" role="search">
        <label htmlFor="reader-data-q" className="sr-only">
          {t("readerData.search")}
        </label>
        <Input id="reader-data-q" dir="auto" value={text} minLength={3} maxLength={200} onChange={(event) => setText(event.target.value)} placeholder={t("readerData.search")} className="min-h-11 flex-1" />
        <Button type="submit" className="min-h-11" disabled={text.trim().length < 3}>
          <Search className="size-4" aria-hidden />
          {t("readerData.find")}
        </Button>
      </form>
      {search.requestId ? <p className="text-sm text-muted-foreground">{t("readerData.fromRequest")}</p> : null}

      {deleted ? (
        <p role="status" className="rounded-xl bg-success-soft px-4 py-3 font-semibold text-success">
          {t("readerData.deleted", { count: Object.values(deleted.deleted).reduce((sum, count) => sum + (count ?? 0), 0) })}
        </p>
      ) : null}

      {search.q.length < 3 ? null : isFetching && !matches ? (
        <Skeleton className="h-32 w-full rounded-xl" aria-busy="true" />
      ) : isError ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
          <p>{t("errors.generic")}</p>
          <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
            <RotateCw className="size-4" aria-hidden />
            {t("contactMessages.retry")}
          </Button>
        </div>
      ) : matches && matches.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-card p-6 text-center text-muted-foreground">{t("readerData.noMatches")}</p>
      ) : matches ? (
        <>
          {READER_DATA_KINDS.map((kind: ReaderDataKindDto) => {
            const ofKind = matches.filter((match) => match.kind === kind);
            if (ofKind.length === 0) return null;
            return (
              <section key={kind} className="flex flex-col gap-2" aria-labelledby={`reader-data-${kind}`}>
                <h2 id={`reader-data-${kind}`} className="font-semibold">
                  {t(`readerData.kinds.${kind}`)} ({ofKind.length})
                </h2>
                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                  {ofKind.map((match) => (
                    <li key={key(match)}>
                      <label className="flex min-h-11 cursor-pointer items-start gap-3 p-3">
                        <Checkbox checked={selected.has(key(match))} onCheckedChange={(value) => toggle(key(match), value === true)} className="mt-1" />
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="break-words" dir="auto">
                            {match.summary}
                          </span>
                          <time dateTime={match.createdAt} className="text-xs text-muted-foreground">
                            {date.format(new Date(match.createdAt))}
                          </time>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <section className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-card p-4" aria-live="polite">
            {confirming ? <p className="text-sm font-semibold text-destructive">{t("readerData.confirmText")}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" className="min-h-11" disabled={chosen.length === 0 || remove.isPending} onClick={() => (confirming ? confirmDelete() : setConfirming(true))}>
                <Trash2 className="size-4" aria-hidden />
                {confirming ? t("readerData.confirm", { count: chosen.length }) : t("readerData.deleteSelected", { count: chosen.length })}
              </Button>
              {confirming ? (
                <Button variant="ghost" className="min-h-11" onClick={() => setConfirming(false)}>
                  {t("contactMessages.cancel")}
                </Button>
              ) : null}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
