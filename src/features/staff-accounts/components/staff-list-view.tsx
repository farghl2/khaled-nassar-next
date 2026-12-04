"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, ShieldCheck, ShieldOff, UserPlus, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { StaffStatusDto } from "@/shared/contracts/staff.contract";
import { useDebounce } from "@/shared/utils/debounce";
import { useStaffList, useStaffRoles } from "../hooks/use-staff";
import { StaffStatusBadge } from "./staff-status-badge";

export function StaffListView({ isOwner }: { isOwner: boolean }) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StaffStatusDto | "all">("all");
  const [roleId, setRoleId] = useState<string>("all");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 300);
  const { data: roles } = useStaffRoles();
  const { data, isPending } = useStaffList({
    q: debouncedSearch || undefined,
    status: status === "all" ? undefined : status,
    roleId: roleId === "all" ? undefined : roleId,
    page,
  });

  const hasFilters = Boolean(debouncedSearch || status !== "all" || roleId !== "all");
  const onlyOwnerExists = !hasFilters && data && data.items.length === 1 && data.items[0]?.isOwner;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-[1_1_16rem]">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t("team.filters.search")}
            aria-label={t("team.filters.search")}
            className="min-h-11 bg-card ps-9"
          />
        </div>

        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value as StaffStatusDto | "all");
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("team.filters.statusLabel")} className="min-h-11 w-40 bg-card">
            <SelectValue placeholder={t("team.filters.allStatuses")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("team.filters.allStatuses")}</SelectItem>
            <SelectItem value="active">{t("team.status.active")}</SelectItem>
            <SelectItem value="suspended">{t("team.status.suspended")}</SelectItem>
            <SelectItem value="expired">{t("team.status.expired")}</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={roleId}
          onValueChange={(value) => {
            setRoleId(value);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("team.filters.roleLabel")} className="min-h-11 w-40 bg-card">
            <SelectValue placeholder={t("team.filters.allRoles")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("team.filters.allRoles")}</SelectItem>
            {roles?.map((role) => (
              <SelectItem key={role.id} value={role.id}>
                {i18n.language === "en" ? role.nameEn : role.nameAr}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : onlyOwnerExists ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Users className="size-6" aria-hidden />
            </span>
            <h2 className="font-display text-lg font-semibold">{t("team.list.emptyTitle")}</h2>
            <p className="max-w-md text-sm text-muted-foreground">{t("team.list.emptyDescription")}</p>
            {isOwner ? (
              <Button asChild size="sm">
                <Link href="/dashboard/team/new">
                  <UserPlus className="size-4" aria-hidden />
                  {t("team.addMember")}
                </Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : !data || data.items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">{t("team.list.noResults")}</CardContent>
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <ul className="divide-y divide-border">
            {data.items.map((member) => {
              const roleLabel = i18n.language === "en" ? member.role.nameEn : member.role.nameAr;
              const lastSignIn = member.lastSignInAt
                ? new Date(member.lastSignInAt).toLocaleDateString(i18n.language === "en" ? "en-US" : "ar-KW", {
                    dateStyle: "medium",
                  })
                : t("team.list.never");
              return (
                <li key={member.id}>
                  <Link
                    href={`/dashboard/team/${member.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{member.name}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground" dir="ltr">
                        {member.email}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{roleLabel}</Badge>
                      <StaffStatusBadge status={member.status} removedAt={member.removedAt} />
                      <Badge variant="outline" className="gap-1">
                        {member.twoFactorEnabled ? (
                          <ShieldCheck className="size-3.5 text-success" aria-hidden />
                        ) : (
                          <ShieldOff className="size-3.5 text-muted-foreground" aria-hidden />
                        )}
                        {member.twoFactorEnabled ? t("team.twoFactor.enabled") : t("team.twoFactor.disabled")}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{lastSignIn}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {data && data.meta.totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{t("team.list.pageOf", { page: data.meta.page, totalPages: data.meta.totalPages })}</span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
              {t("team.list.prevPage")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= data.meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t("team.list.nextPage")}
              <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
