"use client";

import Link from "next/link";
import { ListChecks, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { ArticlesListView, type RenderStoryFileFilter } from "@/features/articles-list";
import { StoryFileFilter } from "@/features/story-file-picker";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";

const renderStoryFileFilter: RenderStoryFileFilter = ({ value, onChange }) => <StoryFileFilter value={value} onChange={onChange} />;

const LIST = ["viewContent", "draft", "editOwn", "editOthers", "publish"] as const;

export function DashboardArticlesPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  if (!actor) return null;
  const has = (permission: string) => actor.isOwner || actor.permissions.includes(permission);
  if (!LIST.some(has)) return <NoAccessScreen />;
  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        title={t("articles.title")}
        actions={
          <>
            {actor.isOwner ? (
              <Button asChild variant="outline" className="min-h-11"><Link href="/dashboard/articles/checklist"><ListChecks className="size-4" aria-hidden />{t("checklist.title")}</Link></Button>
            ) : null}
            {has("draft") ? (
              <Button asChild className="min-h-11"><Link href="/dashboard/articles/new"><Plus className="size-4" aria-hidden />{t("articles.actions.new")}</Link></Button>
            ) : null}
          </>
        }
      />
      <ArticlesListView canCreate={has("draft")} renderStoryFileFilter={has("files") || has("draft") ? renderStoryFileFilter : undefined} />
    </div>
  );
}
