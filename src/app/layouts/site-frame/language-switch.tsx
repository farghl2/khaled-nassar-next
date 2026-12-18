"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Language } from "@/shared/config/languages";
import { languageCookie, pathInLanguage } from "@/shared/routing/language-choice";
import { sendReaderEvent } from "@/shared/lib/analytics";

type Props = { to: Language; text: string };

/** "English" / "عربي": the same page in the other language; the choice is saved on the device for a year. */
export function LanguageSwitch({ to, text }: Props) {
  const pathname = usePathname() ?? `/${to}`;
  return <LanguageLink to={to} text={text} href={pathInLanguage(pathname, to)} />;
}

/** Before the path is known (and without JavaScript): the other language's home. */
export function LanguageLink({ to, text, href = `/${to}` }: Props & { href?: string }) {
  return (
    <Link
      href={href}
      lang={to}
      hrefLang={to}
      onClick={() => {
        document.cookie = languageCookie(to);
        // language_switch (T-GA-02): whether the page has a translation isn't known here, so it isn't sent.
        sendReaderEvent({ name: "language_switch", params: { from: to === "ar" ? "en" : "ar", to } });
      }}
      className="flex min-h-11 shrink-0 items-center rounded-[10px] border px-2.5 text-sm font-bold hover:bg-muted"
    >
      {text}
    </Link>
  );
}
