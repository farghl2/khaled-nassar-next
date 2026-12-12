import { Suspense } from "react";
import type { FrameMenuItem, SiteFrameView } from "@/shared/contracts/site-frame.contract";
import { BrandLogo } from "./brand-logo";
import { DesktopMenu } from "./desktop-menu";
import { LanguageLink, LanguageSwitch } from "./language-switch";
import { MenuDrawer } from "./menu-drawer";
import { ReadingPreferences } from "./reading-preferences";

/** A menu item with its text in the page's language. */
export type MenuEntry = FrameMenuItem & { text: string };

export type HeaderLabels = {
  home: string;
  mainMenu: string;
  menu: string;
  closeMenu: string;
  languageSwitch: string;
  reading: { group: string; dark: string; smaller: string; larger: string };
};

/** Sticky header: menu (drawer on phones), logo and names, reading preferences, language switch (spec 08 §8.3). */
export function SiteHeader({ frame, menu, labels }: { frame: SiteFrameView; menu: MenuEntry[]; labels: HeaderLabels }) {
  const other = frame.language === "ar" ? "en" : "ar";
  const switchProps = { to: other, text: labels.languageSwitch } as const;
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-1 px-2 sm:gap-2 sm:px-4">
        <MenuDrawer items={menu} labels={{ open: labels.menu, close: labels.closeMenu, title: labels.mainMenu }}>
          <ReadingPreferences labels={labels.reading} everywhere />
        </MenuDrawer>
        <div className="min-w-0 flex-1 lg:flex-none">
          <BrandLogo frame={frame} homeLabel={labels.home} />
        </div>
        <DesktopMenu items={menu} label={labels.mainMenu} />
        <ReadingPreferences labels={labels.reading} />
        <Suspense fallback={<LanguageLink {...switchProps} />}>
          <LanguageSwitch {...switchProps} />
        </Suspense>
      </div>
    </header>
  );
}
