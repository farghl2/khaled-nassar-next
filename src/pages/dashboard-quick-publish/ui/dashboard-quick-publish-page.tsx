"use client";

import { useTranslation } from "react-i18next";
import { ChecklistDialog } from "@/features/article-editor";
import { ArticleBannerControls, BreakingReplaceNotice } from "@/features/breaking-controls";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { QuickPublishView, type QuickPublishSlots } from "@/features/quick-publish";
import { PageHeader } from "@/shared/components/common/page-header";
import { uploadPhoneImage } from "@/features/media-library";

const renderChecklist: QuickPublishSlots["renderChecklist"] = (props) => <ChecklistDialog {...props} breaking pending={false} />;
const renderReplaceNotice: QuickPublishSlots["renderReplaceNotice"] = ({ language }) => <BreakingReplaceNotice language={language} />;
const renderBannerControls: QuickPublishSlots["renderBannerControls"] = ({ articleId, language }) => <ArticleBannerControls articleId={articleId} language={language} />;

/** Quick publish from a phone (A-QUICK-01): the page joins the media upload, the breaking checklist and spec 06's banner pieces. */
export function DashboardQuickPublishPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  return (
    <Can permission="breaking" fallback={<NoAccessScreen />}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <PageHeader title={t("quickPublish.title")} />
        <QuickPublishView uploadImage={(file, name) => uploadPhoneImage(file, name, actor?.name ?? "")} renderChecklist={renderChecklist} renderReplaceNotice={renderReplaceNotice} renderBannerControls={renderBannerControls} />
      </div>
    </Can>
  );
}
