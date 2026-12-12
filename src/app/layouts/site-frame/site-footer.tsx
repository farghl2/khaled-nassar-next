import Link from "next/link";
import type { SiteFrameView } from "@/shared/contracts/site-frame.contract";
import type { MenuEntry } from "./site-header";

type Labels = { menu: string; pages: string; social: string; links: Record<string, string>; networks: Record<string, string> };

/**
 * The prototype's footer in three columns: the mark with the site name, the opinion statement, copyright and
 * accounts; then the menu (so a reader without JavaScript, who has no drawer, still reaches every page); then
 * the published pages, the corrections log, photo credits and About (spec 08 §8.3).
 */
export function SiteFooter({ frame, menu, labels }: { frame: SiteFrameView; menu: MenuEntry[]; labels: Labels }) {
  const menuLinks = menu.flatMap((item) =>
    item.kind === "sections" ? item.sections.map((section) => ({ key: section.href, href: section.href, text: section.name })) : [{ key: item.key, href: item.href, text: item.text }],
  );
  const pageLinks = frame.footer.links
    .filter((link) => !menuLinks.some((item) => item.href === link.href))
    .map((link) => ({ key: link.key, href: link.href, text: link.label ?? labels.links[link.key] ?? link.key }));
  const link = "flex min-h-11 items-center text-muted-foreground hover:text-primary";
  const column = (label: string, items: { key: string; href: string; text: string }[]) => (
    <nav aria-label={label}>
      <ul>
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href} className={link}>
              {item.text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
  return (
    <footer className="mt-12 border-t bg-card pb-24 text-[0.88rem] md:pb-0">
      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-7 md:grid-cols-[2fr_1fr_1fr]">
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-2.5 font-display text-base font-bold">
            <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary text-primary-foreground" aria-hidden>
              {frame.letterMark}
            </span>
            {frame.siteName}
          </p>
          <p className="font-semibold" data-testid="opinion-statement">
            {frame.footer.statement}
          </p>
          <p className="text-sm text-muted-foreground">{frame.footer.copyright}</p>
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
        {column(labels.menu, menuLinks)}
        {pageLinks.length > 0 ? column(labels.pages, pageLinks) : null}
      </div>
    </footer>
  );
}
