"use client";

import Link from "next/link";
import { Eye, Lock, Pencil, Shield, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { useRolesList } from "../hooks/use-roles";
import { RolesListSkeleton } from "./roles-skeleton";

export function RolesList() {
  const { t, i18n } = useTranslation();
  const { data: roles, isPending } = useRolesList();

  if (isPending) return <RolesListSkeleton />;

  if (!roles || roles.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">{t("roles.empty")}</CardContent>
      </Card>
    );
  }

  const isEn = i18n.language === "en";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {roles.map((role) => {
        const name = isEn ? role.nameEn : role.nameAr;
        const description = isEn ? role.descriptionEn : role.descriptionAr;
        const memberLabel =
          role.memberCount === 0
            ? t("roles.membersCountZero")
            : role.memberCount === 1
              ? t("roles.membersCountOne")
              : t("roles.membersCount", { count: role.memberCount });

        return (
          <Card key={role.id} className="flex flex-col justify-between">
            <CardHeader className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Shield className="size-4 shrink-0 text-primary" aria-hidden />
                  <span>{name}</span>
                </CardTitle>
                <Badge variant={role.isFixed ? "default" : role.isSystem ? "secondary" : "outline"}>
                  {role.isFixed ? <Lock className="me-1 size-3" aria-hidden /> : null}
                  {role.isFixed ? t("roles.fixedBadge") : role.isSystem ? t("roles.systemBadge") : t("roles.customBadge")}
                </Badge>
              </div>
              <CardDescription>{description ?? "—"}</CardDescription>
            </CardHeader>
            <CardFooter className="flex items-center justify-between gap-2 border-t border-border pt-4">
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Users className="size-3.5" aria-hidden />
                {memberLabel}
              </span>
              <Button asChild variant="outline" size="sm">
                <Link href={`/dashboard/roles/${role.id}`}>
                  {role.isFixed ? <Eye className="size-3.5" aria-hidden /> : <Pencil className="size-3.5" aria-hidden />}
                  {role.isFixed ? t("roles.actions.view") : t("roles.actions.edit")}
                </Link>
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}
