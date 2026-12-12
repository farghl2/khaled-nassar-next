"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { SettingsArticleLabelDto } from "@/shared/contracts/site-settings.contract";
import { ABOUT_LIMITS } from "@/shared/vocabulary/about-page";
import { addSelected } from "../../lib/about";
import type { SettingsSlots } from "../../lib/settings-slots";
import { ReorderList } from "../kit/reorder-list";

/**
 * Up to six articles for one language, shown first on the About page (spec 08 §8.1). Articles are found
 * with spec 03's picker (from the page); one not published in this language is flagged and refused on save.
 */
export function SelectedArticles({
  language,
  value,
  onChange,
  labels,
  renderArticlePicker,
}: {
  language: "ar" | "en";
  value: readonly string[];
  onChange: (ids: string[]) => void;
  /** Titles from the server, by id. */
  labels: Readonly<Record<string, SettingsArticleLabelDto>>;
} & Pick<SettingsSlots, "renderArticlePicker">) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<Record<string, string>>({});
  const languageName = t(`settings.about.languages.${language}`);
  const titleOf = (id: string) => labels[id]?.title[language] ?? labels[id]?.title.ar ?? labels[id]?.title.en ?? picked[id] ?? id;
  const notPublished = (id: string) => labels[id] !== undefined && !labels[id].publishedIn.includes(language);
  const full = value.length >= ABOUT_LIMITS.selectedArticles;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{t("settings.about.articlesFor", { language: languageName })}</span>
      {value.length > 0 ? (
        <ReorderList
          label={t("settings.about.articlesFor", { language: languageName })}
          items={value}
          itemKey={(id) => id}
          itemName={titleOf}
          onChange={onChange}
          renderItem={(id) => (
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium" lang={language}>
                  {titleOf(id)}
                </span>
                {notPublished(id) ? <span className="text-xs text-destructive">{t("settings.about.notPublishedIn", { language: languageName })}</span> : null}
              </span>
              <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-11" aria-label={t("settings.about.removeArticle", { name: titleOf(id) })} onClick={() => onChange(value.filter((current) => current !== id))}>
                <X className="size-4" aria-hidden />
              </Button>
            </div>
          )}
        />
      ) : null}
      {full ? (
        <p className="text-xs text-muted-foreground">{t("settings.about.articlesFull")}</p>
      ) : renderArticlePicker ? (
        renderArticlePicker({
          id: `selected-articles-${language}`,
          onPick: (article) => {
            setPicked((current) => ({ ...current, [article.id]: article.title }));
            onChange(addSelected(value, article.id));
          },
        })
      ) : null}
    </div>
  );
}
