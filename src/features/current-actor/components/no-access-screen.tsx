"use client";

import Link from "next/link";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";

interface NoAccessScreenProps {
  backHref?: string;
}

/** Shown when a signed-in staff member opens a dashboard route they lack permission for (A-USER-05). */
export function NoAccessScreen({ backHref = "/dashboard" }: NoAccessScreenProps) {
  const { t } = useTranslation();

  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-xl items-center justify-center px-4 py-12">
      <Card className="w-full text-center">
        <CardContent className="flex flex-col items-center gap-4 pt-6">
          <div className="flex size-12 items-center justify-center rounded-full bg-destructive-soft text-destructive">
            <ShieldAlert className="size-6" aria-hidden />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold">{t("dashboard.noAccess.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("dashboard.noAccess.description")}</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href={backHref}>
              <ArrowRight className="size-4 rtl:rotate-0 ltr:rotate-180" aria-hidden />
              {t("dashboard.noAccess.backHome")}
            </Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
