import Link from "next/link";
import { NavLink } from "./nav-link";
import { ChevronDown } from "lucide-react";
import type { FrameMenuItem } from "@/shared/contracts/site-frame.contract";

/** The prototype's header links: semibold, a soft brand background on hover and on the current page. */
const LINK = "flex min-h-11 items-center rounded-lg px-3 text-[0.92rem] font-semibold whitespace-nowrap hover:bg-primary-soft hover:text-primary aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary";

/**
 * The menu on wide screens. "Sections" opens a <details> list, so it works without JavaScript.
 * Hidden on phones, where the drawer and the footer carry the same links.
 */
export function DesktopMenu({ items, label }: { items: (FrameMenuItem & { text: string })[]; label: string }) {
  return (
    <nav aria-label={label} className="hidden min-w-0 flex-1 lg:block">
      <ul className="flex flex-wrap items-center gap-1">
        {items.map((item) =>
          item.kind === "sections" ? (
            <li key={item.key} className="relative">
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-lg px-3 text-[0.92rem] font-semibold whitespace-nowrap hover:bg-primary-soft hover:text-primary [&::-webkit-details-marker]:hidden">
                  {item.text}
                  <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <ul className="absolute start-0 top-full z-40 mt-1 min-w-48 rounded-lg border bg-card p-1 shadow-lg">
                  {item.sections.map((section) => (
                    <li key={section.href}>
                      <Link href={section.href} className="flex min-h-11 items-center rounded-md px-3 hover:bg-muted">
                        {section.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ) : (
            <li key={item.key}>
              <NavLink href={item.href} className={LINK}>
                {item.text}
              </NavLink>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
