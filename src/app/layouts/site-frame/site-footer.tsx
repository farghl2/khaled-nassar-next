import Link from "next/link";
import type { SiteFrameView } from "@/shared/contracts/site-frame.contract";
import type { MenuEntry } from "./site-header";

type Labels = { menu: string; social: string; links: Record<string, string>; networks: Record<string, string> };

/**
 * The opinion statement, copyright, accounts and site links (spec 08 §8.3). It also repeats the menu, so a
 * reader without JavaScript (no drawer) can still reach every page.
 */
export function SiteFooter({ frame, menu, labels }: { frame: SiteFrameView; menu: MenuEntry[]; labels: Labels }) {
  const links = [
    ...menu.flatMap((item) => (item.kind === "sections" ? item.sections.map((section) => ({ key: section.href, href: section.href, text: section.name })) : [{ key: item.key, href: item.href, text: item.text }])),
    ...frame.footer.links.filter((link) => !menu.some((item) => item.kind === "link" && item.href === link.href)).map((link) => ({ key: link.key, href: link.href, text: link.label ?? labels.links[link.key] ?? link.key })),
  ];
  const link = "flex min-h-11 items-center hover:text-primary";
  return (
    <footer className="mt-12 border-t bg-card">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 md:grid-cols-[2fr_3fr]">
        <div className="flex flex-col gap-2">
          <p className="font-display text-lg font-bold">{frame.siteName}</p>
          <p className="text-muted-foreground" data-testid="opinion-statement">{frame.footer.statement}</p>
          <p className="text-sm text-muted-foreground">{frame.footer.copyright}</p>
        </div>
        <div className="flex flex-col gap-4">
          <nav aria-label={labels.menu}>
            <ul className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
              {links.map((item) => (
                <li key={item.key}>
                  <Link href={item.href} className={link}>
                    {item.text}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {frame.footer.socials.length > 0 ? (
            <ul aria-label={labels.social} className="flex flex-wrap gap-x-4">
              {frame.footer.socials.map((social) => (
                <li key={social.key}>
                  <a href={social.url} rel="me noopener" target="_blank" className={link}>
                    {labels.networks[social.key] ?? social.key}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
