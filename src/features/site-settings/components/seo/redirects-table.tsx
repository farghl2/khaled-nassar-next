"use client";

import { useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { ArrowLeftRight, Plus, Search, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { RedirectDto } from "@/shared/contracts/redirects.contract";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { cn } from "@/shared/utils/cn";
import { useRedirectMutations, useRedirects } from "../../hooks/use-site-settings";
import { settingsErrorMessage } from "../../hooks/settings-error-message";

type Filter = "all" | "manual" | "automatic";
const PAGE_SIZE = 50;

/** /dashboard/settings/seo/redirects (spec 08 §8.1, §3.5): search, filter, add, change the target, delete. */
export function RedirectsTable() {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const query = { page, pageSize: PAGE_SIZE, ...(q.trim() ? { q: q.trim() } : {}), ...(filter === "all" ? {} : { automatic: filter === "automatic" }) };
  const { data, isPending, isError, refetch } = useRedirects(query);
  const pages = data ? Math.max(1, Math.ceil(data.meta.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader title={t("settings.redirects.title")} back={{ href: "/dashboard/settings/seo", label: t("settings.groups.seo.title") }} />
      <p className="text-sm text-muted-foreground">{t("settings.redirects.description")}</p>

      <AddRedirectForm />

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="redirect-search">{t("settings.redirects.search")}</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground ltr:left-3 rtl:right-3" aria-hidden />
            <Input
              id="redirect-search"
              dir="ltr"
              className="min-h-11 ltr:pl-9 rtl:pr-9"
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("settings.redirects.filter")}>
          {(["all", "manual", "automatic"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setPage(1);
              }}
              className={cn("min-h-11 rounded-full border px-4 text-sm", filter === value ? "border-primary bg-primary-soft font-semibold text-primary" : "border-border hover:border-primary")}
            >
              {t(`settings.redirects.filters.${value}`)}
            </button>
          ))}
        </div>

        {isPending ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-start gap-2">
            <p>{t("settings.errors.generic")}</p>
            <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
              {t("settings.retry")}
            </Button>
          </div>
        ) : data.items.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">{t("settings.redirects.empty")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {data.items.map((row) => (
              <RedirectRow key={row.id} row={row} />
            ))}
          </ul>
        )}

        {data && pages > 1 ? (
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" className="min-h-11" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              {t("settings.history.newer")}
            </Button>
            <span className="text-sm text-muted-foreground">{t("settings.history.page", { page, pages })}</span>
            <Button variant="outline" className="min-h-11" disabled={page >= pages} onClick={() => setPage(page + 1)}>
              {t("settings.history.older")}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The server's message for a refused path, in the dashboard language. */
function useRedirectError(error: unknown): string | null {
  const { t } = useTranslation();
  if (!error) return null;
  return settingsErrorMessage(t, error);
}

function AddRedirectForm() {
  const { t } = useTranslation();
  const { add } = useRedirectMutations();
  const [fromPath, setFromPath] = useState("/ar/");
  const [toPath, setToPath] = useState("/ar/");
  const message = useRedirectError(add.error);
  const fields = isAxiosError<ApiErrorBody>(add.error) ? Object.keys(add.error.response?.data?.error?.fieldErrors ?? {}) : [];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    add.mutate(
      { fromPath, toPath },
      {
        onSuccess: () => {
          setFromPath("/ar/");
          setToPath("/ar/");
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4" aria-labelledby="add-redirect-title">
      <h2 id="add-redirect-title" className="font-semibold">
        {t("settings.redirects.add")}
      </h2>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="redirect-from">{t("settings.redirects.from")}</Label>
          <Input id="redirect-from" dir="ltr" className="min-h-11" value={fromPath} onChange={(event) => setFromPath(event.target.value)} aria-invalid={fields.includes("fromPath")} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="redirect-to">{t("settings.redirects.to")}</Label>
          <Input id="redirect-to" dir="ltr" className="min-h-11" value={toPath} onChange={(event) => setToPath(event.target.value)} aria-invalid={fields.includes("toPath")} />
        </div>
      </div>
      <p className={message ? "text-sm text-destructive" : "text-sm text-muted-foreground"} role={message ? "alert" : undefined}>
        {message ?? t("settings.redirects.pathHint")}
      </p>
      <Button type="submit" className="min-h-11 self-start" disabled={add.isPending}>
        <Plus className="size-4" aria-hidden />
        {t("settings.redirects.addButton")}
      </Button>
    </form>
  );
}

function RedirectRow({ row }: { row: RedirectDto }) {
  const { t } = useTranslation();
  const { update, remove } = useRedirectMutations();
  const [editing, setEditing] = useState(false);
  const [toPath, setToPath] = useState(row.toPath);
  const [confirming, setConfirming] = useState(false);
  const message = useRedirectError(update.error);

  return (
    <li className="flex flex-col gap-2 py-3" data-testid="redirect-row">
      <div className="flex flex-wrap items-center gap-2 text-sm" dir="ltr">
        <span className="break-all font-mono">{row.fromPath}</span>
        <ArrowLeftRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="break-all font-mono">{row.toPath}</span>
      </div>
      {row.isAutomatic ? <span className="self-start rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{t("settings.redirects.automatic")}</span> : null}

      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            update.mutate({ id: row.id, toPath }, { onSuccess: () => setEditing(false) });
          }}
        >
          <Label htmlFor={`redirect-to-${row.id}`}>{t("settings.redirects.to")}</Label>
          <Input id={`redirect-to-${row.id}`} dir="ltr" className="min-h-11" value={toPath} onChange={(event) => setToPath(event.target.value)} aria-invalid={Boolean(message)} />
          {message ? (
            <p className="text-sm text-destructive" role="alert">
              {message}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="min-h-11" disabled={update.isPending}>
              {t("settings.form.save")}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setEditing(false)}>
              {t("settings.form.leave.stay")}
            </Button>
          </div>
        </form>
      ) : confirming ? (
        <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 p-3" role="alertdialog" aria-labelledby={`delete-${row.id}`}>
          <p id={`delete-${row.id}`} className="text-sm">
            {row.isAutomatic ? t("settings.redirects.deleteAutomatic") : t("settings.redirects.deleteConfirm")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" className="min-h-11" disabled={remove.isPending} onClick={() => remove.mutate(row.id)}>
              {t("settings.redirects.deleteYes")}
            </Button>
            <Button variant="outline" className="min-h-11" onClick={() => setConfirming(false)}>
              {t("settings.history.confirmNo")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-11" onClick={() => setEditing(true)}>
            {t("settings.redirects.edit")}
          </Button>
          <Button variant="outline" className="min-h-11 text-destructive" onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" aria-hidden />
            {t("settings.redirects.delete")}
          </Button>
        </div>
      )}
    </li>
  );
}
