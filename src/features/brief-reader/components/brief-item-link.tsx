"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { sendReaderEvent } from "@/shared/lib/analytics";

/** "Keep reading" under a brief item; tells GA which item was opened (`brief_item_click`, T-GA-02). */
export function BriefItemLink({ href, label, briefDate, position }: { href: string; label: string; briefDate: string; position: number }) {
  return (
    <Link
      href={href}
      onClick={() => sendReaderEvent({ name: "brief_item_click", params: { brief_date: briefDate, item_position: position } })}
      className="inline-flex min-h-11 w-fit items-center gap-1 rounded-full border border-border px-4 text-sm font-semibold text-primary hover:border-primary"
    >
      {label}
      <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
    </Link>
  );
}
