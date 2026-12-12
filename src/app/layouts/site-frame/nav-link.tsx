"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * A header menu link that marks the current page (`aria-current`), as the prototype highlights it. Tiny on
 * purpose: `next/link` and `usePathname` are already in every public page's JavaScript.
 */
export function NavLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  const pathname = usePathname();
  const current = pathname === href || (href.split("/").length > 2 && pathname?.startsWith(`${href}/`));
  return (
    <Link href={href} className={className} aria-current={current ? "page" : undefined}>
      {children}
    </Link>
  );
}
