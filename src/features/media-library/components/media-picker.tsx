"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/shared/components/ui/drawer";
import { Input } from "@/shared/components/ui/input";
import { useDebounce } from "@/shared/utils/debounce";
import { useMediaList } from "../hooks/use-media-list";
import type { MediaItem, MediaKind } from "../types/media.types";
import { MediaGrid } from "./media-grid";

interface MediaPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind?: MediaKind;
  onSelect: (item: MediaItem) => void;
}

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isMobile;
}

export function MediaPicker({ open, onOpenChange, kind, onSelect }: MediaPickerProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const { data, isPending, isError, refetch } = useMediaList(
    { kind, status: "ready", q: debouncedSearch.trim() || undefined, page: 1, pageSize: 24 },
    open,
  );

  const handleSelect = (item: MediaItem) => {
    onSelect(item);
    onOpenChange(false);
  };

  const body = (
    <div className="flex flex-col gap-4 overflow-y-auto p-1">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("media.filters.searchPlaceholder")}
          className="ps-9"
        />
      </div>
      <MediaGrid
        items={data?.items ?? []}
        isLoading={isPending}
        isError={isError}
        hasActiveFilters={Boolean(debouncedSearch.trim())}
        onRetry={() => void refetch()}
        onClearFilters={() => setSearch("")}
        onSelect={handleSelect}
      />
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[85dvh] px-4 pb-6">
          <DrawerHeader>
            <DrawerTitle>{t("media.picker.title")}</DrawerTitle>
            <DrawerDescription>{t("media.picker.subtitle")}</DrawerDescription>
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("media.picker.title")}</DialogTitle>
          <DialogDescription>{t("media.picker.subtitle")}</DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
