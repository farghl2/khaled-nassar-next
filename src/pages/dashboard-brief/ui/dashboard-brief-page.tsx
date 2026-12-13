"use client";

import { useParams } from "next/navigation";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { BriefEditorScreen } from "@/features/daily-brief-editor";

/** /dashboard/brief/[id]: one brief's editor (spec 06 §8.2); the editor sets the page title. */
export function DashboardBriefPage() {
  const id = useParams<{ id: string }>()?.id ?? "";
  return (
    <Can permission="brief" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <BriefEditorScreen id={id} />
      </div>
    </Can>
  );
}
