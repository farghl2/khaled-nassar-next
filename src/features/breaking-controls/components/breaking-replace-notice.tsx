"use client";

import { useSyncExternalStore } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { BreakingLanguage } from "@/shared/contracts/breaking.contract";
import { useCurrentBreaking } from "../hooks/use-breaking";

const subscribe = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => (window.removeEventListener("online", onChange), window.removeEventListener("offline", onChange));
};

/**
 * Shown before publishing breaking news (spec 06 §2.5): when a banner is on in that language, publishing
 * replaces it. Offline the phone can't know, so it says "if one is on" instead (a queued post never fails
 * because of the banner).
 */
export function BreakingReplaceNotice({ language }: { language: BreakingLanguage }) {
  const { t } = useTranslation();
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const { data: current } = useCurrentBreaking(language, { enabled: online });

  if (!online) return <Notice text={t("breaking.notice.offline")} />;
  if (!current?.isActive) return null;
  return <Notice text={t("breaking.notice.replaces")} detail={current.headline ? t("breaking.notice.current", { headline: current.headline }) : null} />;
}

function Notice({ text, detail = null }: { text: string; detail?: string | null }) {
  return (
    <div role="status" className="flex items-start gap-2 rounded-md bg-warning-soft p-3 text-sm text-warning">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="flex flex-col gap-1">
        <span className="font-semibold">{text}</span>
        {detail ? <span dir="auto">{detail}</span> : null}
      </span>
    </div>
  );
}
