"use client";

import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ChecklistDialog } from "@/features/article-editor";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { QuickPublishView, type QuickPublishSlots } from "@/features/quick-publish";
import { uploadQuickImage } from "./upload-quick-image";

const renderChecklist: QuickPublishSlots["renderChecklist"] = (props) => <ChecklistDialog {...props} breaking pending={false} />;

/** Quick publish from a phone (A-QUICK-01): the page joins the media upload and the breaking checklist. */
export function DashboardQuickPublishPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  return (
    <Can permission="breaking" fallback={<NoAccessScreen />}>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-6">
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold"><Zap className="size-6 text-destructive" aria-hidden />{t("quickPublish.title")}</h1>
        <QuickPublishView uploadImage={(file, name) => uploadQuickImage(file, name, actor?.name ?? "")} renderChecklist={renderChecklist} />
      </main>
    </Can>
  );
}
