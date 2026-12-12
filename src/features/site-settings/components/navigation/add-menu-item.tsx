"use client";

import { useState } from "react";
import { Link2, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MenuItemDto } from "@/shared/contracts/site-settings.contract";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { MENU_MAX_ITEMS } from "@/shared/vocabulary/site-navigation";
import { canAddItem, linkItem, linkProblem, sectionItem, type MenuSectionOption } from "../../lib/navigation";
import { BilingualField } from "../kit/bilingual-field";

type Mode = "closed" | "section" | "link";

/** "أضف قسم" and "أضف رابط" under the menu (spec 08 §8.1). Static pages join with spec 08 slice 7. */
export function AddMenuItem({ items, sections, onAdd }: { items: readonly MenuItemDto[]; sections: readonly MenuSectionOption[]; onAdd: (item: MenuItemDto) => void }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const [mode, setMode] = useState<Mode>("closed");
  const [sectionId, setSectionId] = useState("");
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState({ ar: "", en: "" });
  const [problem, setProblem] = useState<"url" | "label" | null>(null);
  const linked = new Set(items.flatMap((item) => (item.kind === "section" ? [item.sectionId] : [])));
  const available = sections.filter((section) => !linked.has(section.id));

  if (!canAddItem(items)) return <p className="text-sm text-muted-foreground">{t("settings.navigation.full", { count: MENU_MAX_ITEMS })}</p>;

  const close = () => {
    setMode("closed");
    setSectionId("");
    setUrl("");
    setLabel({ ar: "", en: "" });
    setProblem(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="min-h-11" aria-pressed={mode === "section"} disabled={available.length === 0} onClick={() => setMode(mode === "section" ? "closed" : "section")}>
          <Plus className="size-4" aria-hidden />
          {t("settings.navigation.addSection")}
        </Button>
        <Button type="button" variant="outline" className="min-h-11" aria-pressed={mode === "link"} onClick={() => setMode(mode === "link" ? "closed" : "link")}>
          <Link2 className="size-4" aria-hidden />
          {t("settings.navigation.addLink")}
        </Button>
      </div>

      {mode === "section" ? (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border p-3">
          <div className="flex min-w-52 flex-1 flex-col gap-1.5">
            <Label htmlFor="add-section">{t("settings.navigation.section")}</Label>
            <select id="add-section" value={sectionId} onChange={(event) => setSectionId(event.target.value)} className="min-h-11 rounded-md border border-input bg-card px-3 text-sm">
              <option value="">{t("settings.navigation.chooseSection")}</option>
              {available.map((section) => (
                <option key={section.id} value={section.id}>
                  {language === "en" ? section.nameEn : section.nameAr}
                </option>
              ))}
            </select>
          </div>
          <Button
            type="button"
            className="min-h-11"
            disabled={sectionId === ""}
            onClick={() => {
              onAdd(sectionItem(items, sectionId));
              close();
            }}
          >
            {t("settings.navigation.add")}
          </Button>
        </div>
      ) : null}

      {mode === "link" ? (
        // Enter in these fields adds nothing and must not save the whole form.
        <div className="flex flex-col gap-3 rounded-lg border border-border p-3" onKeyDown={(event) => event.key === "Enter" && event.target instanceof HTMLInputElement && event.preventDefault()}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="add-link-url">{t("settings.navigation.linkUrl")}</Label>
            <Input
              id="add-link-url"
              dir="ltr"
              inputMode="url"
              placeholder="https://"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              aria-invalid={problem === "url"}
              aria-describedby={problem === "url" ? "add-link-problem" : undefined}
              className="min-h-11"
            />
          </div>
          <BilingualField id="add-link-label" label={t("settings.navigation.linkLabel")} value={label} onChange={setLabel} max={40} hint={t("settings.navigation.linkLabelHint")} />
          {problem ? (
            <p id="add-link-problem" role="alert" className="text-sm text-destructive">
              {t(`settings.navigation.linkProblems.${problem}`)}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="button"
              className="min-h-11"
              onClick={() => {
                const found = linkProblem(url, label);
                setProblem(found);
                if (found) return;
                onAdd(linkItem(items, url, label));
                close();
              }}
            >
              {t("settings.navigation.add")}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={close}>
              {t("settings.navigation.cancel")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
