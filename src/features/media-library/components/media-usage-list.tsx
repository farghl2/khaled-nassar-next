"use client";

import Link from "next/link";
import { ExternalLink, Link2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { MediaUsageItem } from "../types/media.types";

export function MediaUsageList({ usages }: { usages: MediaUsageItem[] }) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Link2 className="size-4 text-primary" aria-hidden />
          {t("media.usage.title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {usages.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("media.usage.empty")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {usages.map((usage) => (
              <li
                key={`${usage.ownerType}-${usage.ownerId}-${usage.role}`}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">
                    {usage.title || `${usage.ownerType} · ${usage.ownerId}`}
                  </p>
                  <p className="text-xs text-muted-foreground">{t("media.usage.role", { role: usage.role })}</p>
                </div>
                {usage.href ? (
                  <Link
                    href={usage.href}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <ExternalLink className="size-3.5" aria-hidden />
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
