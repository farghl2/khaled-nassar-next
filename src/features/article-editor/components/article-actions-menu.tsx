"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Copy, EyeOff, History, MoreHorizontal, Pin, Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { useArchive, useDuplicate } from "../hooks/use-live-actions";
import type { ArticleEditorView, EditorTranslation } from "../types/article-editor.types";
import { UnpublishDialog } from "./unpublish-dialog";

/**
 * The article menu (F-J07): versions, duplicate, unpublish, archive or restore, each with its permission;
 * for a published translation also "Pin as lead story" (spec 06 §2.12), which opens the pin page with it chosen.
 */
export function ArticleActionsMenu({ article, translation }: { article: ArticleEditorView; translation: EditorTranslation }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [unpublishing, setUnpublishing] = useState(false);
  const archive = useArchive(article.id);
  const duplicate = useDuplicate(article.id);
  const item = "min-h-11 gap-2";
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label={t("editor.actions.more")}>
            <MoreHorizontal className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem asChild className={item}>
            <Link href={`/dashboard/articles/${article.id}/${translation.language}/versions`}><History className="size-4" aria-hidden />{t("editor.actions.versions")}</Link>
          </DropdownMenuItem>
          {translation.status === "published" ? (
            <DropdownMenuItem asChild className={item}>
              <Link href={`/dashboard/articles/${article.id}/${translation.language}/distribute`}><Share2 className="size-4" aria-hidden />{t("distribution.title")}</Link>
            </DropdownMenuItem>
          ) : null}
          {article.can.pinLeadStory && translation.status === "published" ? (
            <DropdownMenuItem asChild className={item}>
              <Link href={`/dashboard/settings/navigation/lead-story?language=${translation.language}&article=${article.id}`}><Pin className="size-4" aria-hidden />{t("editor.actions.pinLeadStory")}</Link>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem className={item} onSelect={() => duplicate.mutate(undefined, { onSuccess: (view) => router.push(`/dashboard/articles/${view.id}/${view.originalLanguage}`) })}>
            <Copy className="size-4" aria-hidden />{t("editor.actions.duplicate")}
          </DropdownMenuItem>
          {article.can.publish && translation.status === "published" ? (
            <DropdownMenuItem className={item} onSelect={() => setUnpublishing(true)}>
              <EyeOff className="size-4" aria-hidden />{t("editor.actions.unpublish")}
            </DropdownMenuItem>
          ) : null}
          {article.can.archive ? (
            <DropdownMenuItem className={item} onSelect={() => archive.mutate(Boolean(article.archivedAt))}>
              {article.archivedAt ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
              {article.archivedAt ? t("editor.actions.restore") : t("editor.actions.archive")}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <UnpublishDialog article={article} translation={translation} open={unpublishing} onOpenChange={setUnpublishing} />
    </>
  );
}
