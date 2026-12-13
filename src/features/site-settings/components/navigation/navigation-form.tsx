"use client";

import { LayoutList, Menu } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Switch } from "@/shared/components/ui/switch";
import type { LeadStoryPinDto } from "@/shared/contracts/lead-story.contract";
import type { SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import type { MenuBuiltin } from "@/shared/vocabulary/site-navigation";
import { useSettingsForm, type SettingsForm } from "../../hooks/use-settings-form";
import { useSettingsFieldErrors } from "../../hooks/use-settings-field-errors";
import { flaggedItemIds, itemName, type MenuSectionOption } from "../../lib/navigation";
import { ReorderList } from "../kit/reorder-list";
import { SettingsFormPage } from "../kit/settings-form-page";
import { AddMenuItem } from "./add-menu-item";
import { LeadStorySummary } from "./lead-story-summary";
import { MenuRow } from "./menu-row";

interface NavigationFormProps {
  menu: SettingsGroupDto<"menu">;
  home: SettingsGroupDto<"home">;
  sections: readonly MenuSectionOption[];
  leadStories: readonly LeadStoryPinDto[];
}

/**
 * The menu and the home page blocks (A-SITE-04, spec 08 §8.1): two groups on one screen with one Save.
 * Save writes the menu first, then the home blocks; each keeps its own version.
 */
export function NavigationForm({ menu, home, sections, leadStories }: NavigationFormProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const menuForm = useSettingsForm(menu);
  const homeForm = useSettingsForm(home);
  const errors = useSettingsFieldErrors(menuForm.error ?? homeForm.error, {});
  const items = menuForm.values.items;
  const flagged = flaggedItemIds(items, sections);
  const names = {
    builtin: (key: string) => t(`settings.navigation.names.${key as MenuBuiltin}`),
    section: (id: string) => {
      const section = sections.find((candidate) => candidate.id === id);
      return section ? (language === "en" ? section.nameEn : section.nameAr) : null;
    },
    page: t("settings.navigation.kinds.page"),
    missing: t("settings.navigation.missingSection"),
  };
  const nameOf = (item: (typeof items)[number]) => itemName(item, language, names);

  const form: SettingsForm = {
    dirty: menuForm.dirty || homeForm.dirty,
    saving: menuForm.saving || homeForm.saving,
    restoredDraft: menuForm.restoredDraft || homeForm.restoredDraft,
    discard: () => {
      menuForm.discard();
      homeForm.discard();
    },
    submit: (onSaved) => {
      const saveHome = () => (homeForm.dirty ? homeForm.submit(onSaved) : onSaved?.());
      if (menuForm.dirty) menuForm.submit(saveHome);
      else saveHome();
    },
  };

  return (
    <SettingsFormPage title={t("settings.groups.navigation.title")} form={form}>
      <FormCard title={t("settings.navigation.cards.menu")} icon={<Menu className="size-4 text-primary" aria-hidden />}>
        <div id="field-items" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
          <p className="text-sm text-muted-foreground">{t("settings.navigation.menuHint")}</p>
          <ReorderList
            label={t("settings.navigation.cards.menu")}
            items={items}
            itemKey={(item) => item.id}
            itemName={nameOf}
            onChange={menuForm.set("items")}
            renderItem={(item) => (
              <MenuRow
                item={item}
                name={nameOf(item)}
                flagged={flagged.has(item.id)}
                onChange={(changed) => menuForm.set("items")(items.map((current) => (current.id === item.id ? changed : current)))}
                onRemove={() => menuForm.set("items")(items.filter((current) => current.id !== item.id))}
              />
            )}
          />
          {errors.items ? (
            <p role="alert" className="text-sm text-destructive">
              {errors.items}
            </p>
          ) : null}
          <AddMenuItem items={items} sections={sections} onAdd={(item) => menuForm.set("items")([...items, item])} />
        </div>
      </FormCard>

      <LeadStorySummary pins={leadStories} />

      <FormCard title={t("settings.navigation.cards.home")} icon={<LayoutList className="size-4 text-primary" aria-hidden />}>
        <div id="field-blocks" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
          <p className="text-sm text-muted-foreground">{t("settings.navigation.leadStaysFirst")}</p>
          <ReorderList
            label={t("settings.navigation.cards.home")}
            items={homeForm.values.blocks}
            itemKey={(block) => block.key}
            itemName={(block) => t(`settings.navigation.names.${block.key}`)}
            onChange={homeForm.set("blocks")}
            renderItem={(block) => (
              <div className="flex items-center gap-2">
                <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                  <Switch size="touch"
                    checked={block.visible}
                    onCheckedChange={(visible) => homeForm.set("blocks")(homeForm.values.blocks.map((current) => (current.key === block.key ? { ...current, visible } : current)))}
                    aria-label={t("settings.navigation.showBlock", { name: t(`settings.navigation.names.${block.key}`) })}
                  />
                </label>
                <span className="flex flex-col">
                  <span className={block.visible ? "font-medium" : "font-medium text-muted-foreground"}>{t(`settings.navigation.names.${block.key}`)}</span>
                  {/* Spec 06 §8.3: breaking is a bar over the page, so its place in the order changes nothing. */}
                  {block.key === "breaking" ? <span className="text-xs text-muted-foreground">{t("settings.navigation.breakingAlwaysOnTop")}</span> : null}
                </span>
              </div>
            )}
          />
          {errors.blocks ? (
            <p role="alert" className="text-sm text-destructive">
              {errors.blocks}
            </p>
          ) : null}
        </div>
      </FormCard>
    </SettingsFormPage>
  );
}
