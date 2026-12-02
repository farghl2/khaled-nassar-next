"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Link2, Loader2, TriangleAlert, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { queryKeys } from "@/shared/api/query-keys";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { SlugCheckDto, SlugCheckQueryDto } from "@/shared/contracts/sections.contract";
import { useDebounce } from "@/shared/utils/debounce";
import { isSlug } from "@/shared/vocabulary/slug";

interface SlugFieldProps {
  id: string;
  kind: SlugCheckQueryDto["kind"];
  value: string;
  onChange: (value: string) => void;
  /** e.g. "/ar/sections/": shown before the field so people see the whole link. */
  prefix: string;
  check: (query: SlugCheckQueryDto) => Promise<SlugCheckDto>;
  /** The section or tag being edited, so its own slug counts as free. */
  excludeId?: string;
  /** The saved slug; changing it shows the redirect note. */
  savedSlug?: string;
  error?: string;
}

/** English slug with a live availability check (spec 04 §8). Used by the section and tag forms. */
export function SlugField({ id, kind, value, onChange, prefix, check, excludeId, savedSlug, error }: SlugFieldProps) {
  const { t } = useTranslation();
  const slug = useDebounce(value.trim(), 400);
  const changed = Boolean(savedSlug) && slug !== savedSlug;
  const status = useQuery({
    queryKey: queryKeys.slugs.check(kind, slug, excludeId),
    queryFn: () => check({ kind, slug, ...(excludeId ? { excludeId } : {}) }),
    enabled: isSlug(slug) && slug !== savedSlug,
    meta: { silent: true },
  });

  let message: { icon: typeof CheckCircle2; text: string; tone: string } | null = null;
  if (error) message = { icon: XCircle, text: error, tone: "text-destructive" };
  else if (slug && !isSlug(slug)) message = { icon: XCircle, text: t("taxonomy.slug.invalid"), tone: "text-destructive" };
  else if (status.isFetching) message = { icon: Loader2, text: t("taxonomy.slug.checking"), tone: "text-muted-foreground" };
  else if (status.data?.available === false && status.data.reason === "taken") message = { icon: XCircle, text: t("taxonomy.slug.taken"), tone: "text-destructive" };
  else if (status.data?.available === false && status.data.reason === "reserved") message = { icon: XCircle, text: t("taxonomy.slug.reserved"), tone: "text-destructive" };
  else if (status.data?.available) message = { icon: CheckCircle2, text: t("taxonomy.slug.available"), tone: "text-success" };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{t("taxonomy.slug.label")}</Label>
      <div className="flex items-center gap-2 rounded-md border border-input bg-background ps-3 focus-within:ring-2 focus-within:ring-ring" dir="ltr">
        <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="ltr shrink-0 text-sm text-muted-foreground">{prefix}</span>
        <Input
          id={id}
          dir="ltr"
          className="ltr min-h-11 border-0 ps-0 shadow-none focus-visible:ring-0 sm:min-h-9"
          value={value}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
          aria-invalid={Boolean(error) || (status.data?.available === false)}
          aria-describedby={`${id}-hint ${id}-status`}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">{t("taxonomy.slug.hint")}</p>
      <p id={`${id}-status`} aria-live="polite" className="min-h-4 text-xs">
        {message ? (
          <span className={`inline-flex items-center gap-1 ${message.tone}`}>
            <message.icon className={`size-3.5 ${message.icon === Loader2 ? "animate-spin" : ""}`} aria-hidden />
            {message.text}
          </span>
        ) : null}
      </p>
      {changed && isSlug(slug) ? (
        <p className="flex items-start gap-1.5 rounded-md bg-warning-soft p-2 text-xs text-foreground">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
          {t("taxonomy.slug.changeWarning")}
        </p>
      ) : null}
    </div>
  );
}
