"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";
import { useSettingsGroups } from "../../hooks/use-site-settings";
import { screenSummaryText } from "../../lib/group-summary";
import { canOpenScreen, SETTINGS_ELSEWHERE, SETTINGS_SCREENS } from "../../lib/settings-screens";
import { normalise, searchSettings } from "../../lib/settings-search";

type Actor = Pick<CurrentActorDto, "isOwner" | "permissions" | "dashboardLanguage">;

/** The settings hub (spec 08 §8.1, A-SITE-01): a card per group the actor may edit, and search in both languages. */
export function SettingsHub({ actor }: { actor: Actor }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const [query, setQuery] = useState("");
  const { data: groups, isPending } = useSettingsGroups();

  const screens = useMemo(
    () => SETTINGS_SCREENS.filter((screen) => canOpenScreen(actor, screen) && (screen.groups.length === 0 || groups?.some((group) => screen.groups.includes(group.key)))),
    [actor, groups],
  );
  const openable = useMemo(() => new Set<string>(screens.map((screen) => screen.key)), [screens]);
  const searching = normalise(query) !== "";
  const titleHits = screens.filter((screen) => searching && normalise(`${t(`settings.groups.${screen.key}.title`)} ${t(`settings.groups.${screen.key}.title`, { lng: language === "ar" ? "en" : "ar" })}`).includes(normalise(query)));
  const fieldHits = searching ? searchSettings(query, language, openable) : [];

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("settings.hub.searchPlaceholder")}
          aria-label={t("settings.hub.search")}
          className="min-h-11 ps-9"
        />
      </div>

      {searching ? (
        titleHits.length + fieldHits.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">{t("settings.hub.noMatch")}</p>
        ) : (
          <ul className="flex flex-col gap-2" aria-label={t("settings.hub.results")}>
            {titleHits.map((screen) => (
              <li key={screen.key}>
                <ResultLink href={screen.href} title={t(`settings.groups.${screen.key}.title`)} />
              </li>
            ))}
            {fieldHits.map((hit) => (
              <li key={`${hit.screen}.${hit.field}`}>
                <ResultLink href={hit.href} title={hit.label} context={t(`settings.groups.${hit.screen as "identity"}.title`)} />
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          {isPending ? (
            <div className="grid gap-3 md:grid-cols-2" aria-busy="true">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </div>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {screens.map((screen) => {
                const Icon = screen.icon;
                const summaries = Object.fromEntries((groups ?? []).filter((item) => screen.groups.includes(item.key)).map((item) => [item.key, item.summary]));
                const summary = screenSummaryText(t, screen.key, summaries, language) || t(`settings.groups.${screen.key}.description`);
                return (
                  // min-w-0: a grid item would otherwise grow to its one-line summary and scroll the phone sideways.
                  <li key={screen.key} className="min-w-0">
                    {/* The prototype's card: icon and title on one line, the summary under it, an arrow at the end. */}
                    <Link href={screen.href} className="flex min-h-24 items-center gap-3 rounded-[14px] border border-border bg-card p-4 hover:border-primary focus-visible:outline-2 focus-visible:outline-ring">
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <span className="flex items-center gap-1.5 font-bold">
                          <Icon className="size-[18px] shrink-0" aria-hidden />
                          {t(`settings.groups.${screen.key}.title`)}
                        </span>
                        <span className="block truncate text-[0.85rem] text-muted-foreground">{summary}</span>
                      </span>
                      <ChevronLeft className="size-5 shrink-0 ltr:rotate-180" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Elsewhere actor={actor} />
        </>
      )}
    </div>
  );
}

function ResultLink({ href, title, context }: { href: string; title: string; context?: string }) {
  return (
    <Link href={href} className="flex min-h-11 flex-col justify-center rounded-lg border border-border bg-card px-4 py-2 hover:border-primary focus-visible:outline-2 focus-visible:outline-ring">
      <span className="font-semibold">{title}</span>
      {context ? <span className="text-xs text-muted-foreground">{context}</span> : null}
    </Link>
  );
}

function Elsewhere({ actor }: { actor: Actor }) {
  const { t } = useTranslation();
  const links = SETTINGS_ELSEWHERE.filter((link) => (link.ownerOnly ? actor.isOwner : actor.isOwner || (link.permission !== null && actor.permissions.includes(link.permission))));
  if (links.length === 0) return null;
  return (
    <nav aria-labelledby="settings-elsewhere" className="flex flex-col gap-2">
      <h2 id="settings-elsewhere" className="text-sm font-bold text-muted-foreground">
        {t("settings.hub.elsewhere")}
      </h2>
      <div className="flex flex-wrap gap-2">
        {links.map((link) => (
          <Link key={link.key} href={link.href} className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">
            {t(`settings.hub.links.${link.key}`)}
          </Link>
        ))}
      </div>
    </nav>
  );
}
