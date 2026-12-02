"use client";

import Link from "next/link";
import { ArrowRight, FolderTree } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/shared/components/ui/button";

interface SectionsPageHeaderProps {
  title: string;
  subtitle?: string;
  back: { href: string; label: string };
  actions?: ReactNode;
}

/** Same header shape as the media and roles pages until the dashboard shell's PageHeader lands. */
export function SectionsPageHeader({ title, subtitle, back, actions }: SectionsPageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
      <div>
        <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold sm:text-3xl">
          <FolderTree className="size-7 text-primary" aria-hidden />
          {title}
        </h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" className="min-h-11 sm:min-h-8">
          <Link href={back.href}>
            <ArrowRight className="size-4 ltr:rotate-180" aria-hidden />
            {back.label}
          </Link>
        </Button>
        {actions}
      </div>
    </header>
  );
}
