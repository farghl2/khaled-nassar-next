"use client";

import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import type { TagSort, useTagFilters } from "../hooks/use-tags";
import { KindChips } from "./kind-chips";

/** One toolbar row, as in the prototype: search (debounced in the hook), sort and kind chips (spec 04 §8). */
export function TagFilters({ state }: { state: ReturnType<typeof useTagFilters> }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-[1_1_16rem]">
        <Label htmlFor="tag-search" className="sr-only">{t("placeholders.search", { field: t("taxonomy.tags.search") })}</Label>
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          id="tag-search"
          type="search"
          className="min-h-11 bg-card ps-9"
          value={state.raw.q}
          onChange={(event) => state.setSearch(event.target.value)}
          placeholder={t("placeholders.search", { field: t("taxonomy.tags.search") })}
        />
      </div>
      <Label htmlFor="tag-sort" className="sr-only">{t("taxonomy.tags.sort.label")}</Label>
      <Select value={state.filters.sort} onValueChange={(value) => state.setSort(value as TagSort)}>
        <SelectTrigger id="tag-sort" className="min-h-11 w-40 bg-card">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="name">{t("taxonomy.tags.sort.name")}</SelectItem>
          <SelectItem value="mostUsed">{t("taxonomy.tags.sort.mostUsed")}</SelectItem>
          <SelectItem value="newest">{t("taxonomy.tags.sort.newest")}</SelectItem>
        </SelectContent>
      </Select>
      <KindChips label={t("taxonomy.tags.fields.kind")} value={state.filters.kind} onChange={state.setKind} withAll plural />
    </div>
  );
}
