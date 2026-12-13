"use client";

import { useState } from "react";
import { FileText, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/shared/components/ui/drawer";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { BriefArticleOptionDto } from "@/shared/contracts/brief.contract";
import { useDebounce } from "@/shared/utils/debounce";
import { useBriefArticleOptions } from "../hooks/use-briefs";
import { useIsPhone } from "../hooks/use-is-phone";
import type { BriefLanguage } from "../services/brief.service";

interface BriefArticlePickerProps {
  open: boolean;
  language: BriefLanguage;
  onOpenChange: (open: boolean) => void;
  onPick: (option: BriefArticleOptionDto) => void;
}

/**
 * "Link an article" (spec 06 §8.2, A-BRIEF-01): the latest published articles in the brief's language, with
 * search. A bottom sheet on phones, a dialog on desktop. Picking one fills the item's empty fields.
 */
export function BriefArticlePicker({ open, language, onOpenChange, onPick }: BriefArticlePickerProps) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const title = t("briefEditor.picker.title");
  const description = t("briefEditor.picker.description");
  const body = open ? <PickerBody language={language} onPick={(option) => (onPick(option), onOpenChange(false))} /> : null;

  if (isPhone)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[85dvh]">
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-4 pb-6">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}

function PickerBody({ language, onPick }: { language: BriefLanguage; onPick: (option: BriefArticleOptionDto) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const q = useDebounce(text.trim(), 250);
  const { data, isPending, isError, isFetching } = useBriefArticleOptions(language, q, true);

  let list;
  if (isPending) list = <Skeleton className="h-40 w-full" />;
  else if (isError) list = <p className="p-3 text-sm text-destructive">{t("briefEditor.picker.loadError")}</p>;
  else if (data.length === 0) list = <p className="p-3 text-sm text-muted-foreground">{q ? t("briefEditor.picker.noResults") : t("briefEditor.picker.empty")}</p>;
  else
    list = (
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border" aria-busy={isFetching}>
        {data.map((option) => (
          <li key={option.articleId}>
            <button type="button" className="flex min-h-11 w-full items-start gap-3 px-3 py-2.5 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-none" onClick={() => onPick(option)}>
              <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold" dir="auto">{option.title}</span>
                <span className="block text-xs text-muted-foreground">{t("briefEditor.picker.published", { date: option.publishedAt.slice(0, 10) })}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder={t("briefEditor.picker.search")} aria-label={t("briefEditor.picker.search")} className="min-h-11 ps-9" />
      </div>
      {list}
    </div>
  );
}
