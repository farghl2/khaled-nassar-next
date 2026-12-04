"use client";

import type { ReactNode } from "react";
import { FolderTree } from "lucide-react";
import { PageHeader } from "@/shared/components/common/page-header";

interface SectionsPageHeaderProps {
  title: string;
  subtitle?: string;
  /** For pages under the list (new, edit): a link back up to it. */
  back?: { href: string; label: string };
  actions?: ReactNode;
}

/** The dashboard's shared PageHeader with this area's icon. */
export function SectionsPageHeader({ title, subtitle, back, actions }: SectionsPageHeaderProps) {
  return <PageHeader icon={FolderTree} title={title} description={subtitle} back={back} actions={actions} />;
}
