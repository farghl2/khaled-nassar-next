"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { queryKeys } from "@/shared/api/query-keys";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { useDebounce } from "@/shared/utils/debounce";
import { isSlug } from "@/shared/vocabulary/slug";
import { storyFilesService } from "../services/story-files.service";

/** The file's English address with a live availability check (spec 05 §8 "Address"). */
export function StoryFileSlugInput({ id, value, onChange, fileId, savedSlug, error }: { id: string; value: string; onChange: (value: string) => void; fileId?: string; savedSlug?: string | null; error?: string }) {
  const { t } = useTranslation();
  const slug = useDebounce(value.trim(), 400);
  const check = useQuery({
    queryKey: [...queryKeys.storyFiles.all, "slug-check", slug, fileId ?? ""],
    queryFn: () => storyFilesService.checkSlug(slug, fileId),
    enabled: isSlug(slug) && slug !== savedSlug,
    meta: { silent: true },
  });

  let note: { text: string; tone: string; icon: typeof CheckCircle2 | null } = { text: t("storyFiles.hints.slug"), tone: "text-muted-foreground", icon: null };
  if (error) note = { text: error, tone: "text-destructive", icon: XCircle };
  else if (slug && !isSlug(slug)) note = { text: t("storyFiles.errors.STORY_FILE_SLUG_INVALID"), tone: "text-destructive", icon: XCircle };
  else if (check.isFetching) note = { text: t("storyFiles.slug.checking"), tone: "text-muted-foreground", icon: Loader2 };
  else if (check.data?.available) note = { text: t("storyFiles.slug.available"), tone: "text-success", icon: CheckCircle2 };
  else if (check.data)
    note = {
      text: `${t(check.data.reason === "reserved" ? "storyFiles.errors.STORY_FILE_SLUG_RESERVED" : "storyFiles.errors.STORY_FILE_SLUG_TAKEN")}${check.data.suggestion ? ` ${t("storyFiles.slug.try", { slug: check.data.suggestion })}` : ""}`,
      tone: "text-destructive",
      icon: XCircle,
    };
  const Icon = note.icon;

  return (
    <div className="space-y-1.5 sm:col-span-2">
      <Label htmlFor={id}>{t("storyFiles.fields.slug")}</Label>
      <div className="flex items-stretch overflow-hidden rounded-md border border-input focus-within:ring-2 focus-within:ring-ring" dir="ltr">
        <span className="hidden items-center bg-muted px-3 text-sm text-muted-foreground sm:flex">/ar/files/</span>
        <Input id={id} dir="ltr" value={value} onChange={(event) => onChange(event.target.value.toLowerCase())} className="min-h-11 rounded-none border-0 focus-visible:ring-0 sm:min-h-9" aria-invalid={note.tone === "text-destructive"} aria-describedby={`${id}-note`} autoComplete="off" />
      </div>
      <p id={`${id}-note`} className={`flex items-center gap-1.5 text-xs ${note.tone}`} aria-live="polite">
        {Icon ? <Icon className={`size-3.5 shrink-0 ${Icon === Loader2 ? "animate-spin" : ""}`} aria-hidden /> : null}
        {note.text}
      </p>
    </div>
  );
}
