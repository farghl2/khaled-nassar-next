import { notFound } from "next/navigation";
import { SitePreview } from "@/app/layouts/site-frame/site-preview";
import { isPreviewKind, PREVIEW_KINDS } from "@/shared/lib/settings-preview";

export function generateStaticParams() {
  return PREVIEW_KINDS.map((kind) => ({ kind }));
}

/**
 * The settings preview iframe (spec 08 §2.20). It shows nothing until the settings form, on this same
 * site, sends its draft, so it needs no data of its own.
 */
export default async function SettingsPreviewPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!isPreviewKind(kind)) notFound();
  return <SitePreview />;
}
