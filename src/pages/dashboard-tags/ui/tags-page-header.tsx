"use client";

import type { ReactNode } from "react";
import { Tags } from "lucide-react";
import { PageHeader } from "@/shared/components/common/page-header";

interface TagsPageHeaderProps {
  title: string;
  subtitle?: string;
  /** For pages under the list (new, edit): a link back up to it. */
  back?: { href: string; label: string };
  actions?: ReactNode;
}

/** The dashboard's shared PageHeader with this area's icon. */
export function TagsPageHeader({ title, subtitle, back, actions }: TagsPageHeaderProps) {
  return <PageHeader icon={Tags} title={title} description={subtitle} back={back} actions={actions} />;
}
