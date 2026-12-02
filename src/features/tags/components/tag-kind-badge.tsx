"use client";

import { Building2, Hash, MapPin, User, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import type { TagKindDto } from "@/shared/contracts/tags.contract";

export const TAG_KIND_ICONS: Record<TagKindDto, LucideIcon> = { person: User, organisation: Building2, place: MapPin, topic: Hash };

/** Kind with its icon and label, never colour alone. */
export function TagKindBadge({ kind }: { kind: TagKindDto }) {
  const { t } = useTranslation();
  const Icon = TAG_KIND_ICONS[kind];
  return (
    <Badge variant="secondary" className="gap-1">
      <Icon className="size-3" aria-hidden />
      {t(`taxonomy.tags.kinds.${kind}`)}
    </Badge>
  );
}
