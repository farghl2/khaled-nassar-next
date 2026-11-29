"use client";

import { useState } from "react";
import { Activity, Laptop } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { useStaffActivity, useStaffSignIns } from "../hooks/use-staff";

export function StaffHistoryTabs({ staffId }: { staffId: string }) {
  const { t, i18n } = useTranslation();
  const [activityPage] = useState(1);
  const [signInsPage] = useState(1);

  const { data: activity, isPending: activityLoading } = useStaffActivity(staffId, activityPage);
  const { data: signIns, isPending: signInsLoading } = useStaffSignIns(staffId, signInsPage);

  const locale = i18n.language === "en" ? "en-US" : "ar-KW";

  return (
    <Tabs defaultValue="activity">
      <TabsList>
        <TabsTrigger value="activity" className="gap-1.5">
          <Activity className="size-4" aria-hidden />
          {t("team.detail.tabs.activity")}
        </TabsTrigger>
        <TabsTrigger value="signIns" className="gap-1.5">
          <Laptop className="size-4" aria-hidden />
          {t("team.detail.tabs.signIns")}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="activity">
        <Card>
          <CardContent className="pt-6">
            {activityLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !activity || activity.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("team.detail.activityEmpty")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {activity.items.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono text-xs">
                        {entry.action}
                      </Badge>
                      <span className="text-muted-foreground">{entry.entityType}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(entry.createdAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="signIns">
        <Card>
          <CardContent className="pt-6">
            {signInsLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !signIns || signIns.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("team.detail.signInsEmpty")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {signIns.items.map((session) => (
                  <li key={session.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{session.device ?? "—"}</span>
                      {session.country ? <Badge variant="secondary">{session.country}</Badge> : null}
                      {session.revokedAt ? (
                        <Badge variant="outline">{t("team.detail.revokedAt")}</Badge>
                      ) : (
                        <Badge variant="secondary">{t("team.detail.activeSession")}</Badge>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(session.createdAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
