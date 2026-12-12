"use client";

import { useMemo, useState } from "react";
import { Bot, FileCode, Globe, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { publicEnv } from "@/shared/config/env";
import { aiCrawlersValueContract, type SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import { AI_CRAWLER_LIMITS, AI_CRAWLERS, REFERRER_DOMAIN, type CrawlerGroup } from "@/shared/vocabulary/ai-crawlers";
import { buildRobotsTxt } from "@/shared/vocabulary/robots-txt";
import { useSettingsForm } from "../../hooks/use-settings-form";
import { clientFieldErrors, useSettingsFieldErrors, type SettingsFieldReason } from "../../hooks/use-settings-field-errors";
import { ChoiceChips } from "../kit/choice-chips";
import { SettingsFormPage } from "../kit/settings-form-page";
import { CrawlerCheckPanel } from "./crawler-check-panel";
import { TrainingQuestionCard } from "./training-question-card";

/** The AI crawlers screen (A-SET-03, spec 08 §8.1): a switch per bot in two groups, extra rules, assistant sites, the robots.txt preview and the check. */
export function AiCrawlersForm({ group }: { group: SettingsGroupDto<"ai_crawlers"> }) {
  const { t } = useTranslation();
  const form = useSettingsForm(group);
  const { values, set } = form;
  const [clientErrors, setClientErrors] = useState<Record<string, SettingsFieldReason>>({});
  const errors = useSettingsFieldErrors(form.error, clientErrors);

  const checked = {
    ...form,
    submit: (onSaved?: () => void) => {
      const parsed = aiCrawlersValueContract.safeParse(values);
      const found = parsed.success ? {} : clientFieldErrors(parsed.error.issues);
      setClientErrors(found);
      if (Object.keys(found).length === 0) form.submit(onSaved);
    },
  };

  // The same file the site serves for this policy, as it reads on the live site.
  const robotsPreview = useMemo(
    () =>
      buildRobotsTxt({
        indexable: true,
        crawlers: [...AI_CRAWLERS.map((crawler) => ({ userAgent: crawler.userAgent, allow: values.bots[crawler.userAgent] })), ...values.extraRules.filter((rule) => rule.userAgent.trim() !== "")],
        sitemapUrl: new URL("/sitemap.xml", publicEnv.NEXT_PUBLIC_SITE_URL).toString(),
      }),
    [values.bots, values.extraRules],
  );

  return (
    <SettingsFormPage title={t("settings.groups.ai_crawlers.title")} form={checked}>
      {group.version === 0 ? <TrainingQuestionCard group={group} /> : null}

      {(["answer", "training"] as const).map((crawlerGroup) => (
        <BotGroupCard key={crawlerGroup} crawlerGroup={crawlerGroup} bots={values.bots} onChange={(name, allowed) => set("bots")({ ...values.bots, [name]: allowed })} />
      ))}

      <FormCard title={t("settings.aiCrawlers.cards.extraRules")} icon={<Plus className="size-4 text-primary" aria-hidden />}>
        <div id="field-extraRules" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
          <p className="text-sm text-muted-foreground">{t("settings.aiCrawlers.extraRulesHint")}</p>
          <ul className="flex flex-col gap-3">
            {values.extraRules.map((rule, index) => (
              <li key={index} className="flex flex-wrap items-end gap-2">
                <div className="flex min-w-48 flex-1 flex-col gap-1.5">
                  <Label htmlFor={`extra-rule-${index}`}>{t("settings.aiCrawlers.userAgent")}</Label>
                  <Input
                    id={`extra-rule-${index}`}
                    dir="ltr"
                    className="min-h-11 font-mono"
                    placeholder="Bytespider"
                    value={rule.userAgent}
                    onChange={(event) => set("extraRules")(values.extraRules.map((current, at) => (at === index ? { ...current, userAgent: event.target.value } : current)))}
                  />
                </div>
                <ChoiceChips
                  id={`extra-rule-${index}-access`}
                  label={t("settings.aiCrawlers.access")}
                  value={rule.allow ? "allow" : "block"}
                  options={[
                    { value: "allow", label: t("settings.aiCrawlers.allow") },
                    { value: "block", label: t("settings.aiCrawlers.block") },
                  ]}
                  onChange={(choice) => set("extraRules")(values.extraRules.map((current, at) => (at === index ? { ...current, allow: choice === "allow" } : current)))}
                />
                <Button
                  type="button"
                  variant="ghost"
                  className="size-11"
                  aria-label={t("settings.aiCrawlers.removeRule", { name: rule.userAgent || "—" })}
                  onClick={() => set("extraRules")(values.extraRules.filter((_, at) => at !== index))}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
          {errors.extraRules ? <p className="text-sm text-destructive">{errors.extraRules}</p> : null}
          <Button
            type="button"
            variant="outline"
            className="min-h-11 self-start"
            disabled={values.extraRules.length >= AI_CRAWLER_LIMITS.extraRules}
            onClick={() => set("extraRules")([...values.extraRules, { userAgent: "", allow: false }])}
          >
            <Plus className="size-4" aria-hidden />
            {t("settings.aiCrawlers.addRule")}
          </Button>
        </div>
      </FormCard>

      <FormCard title={t("settings.aiCrawlers.cards.referrers")} icon={<Globe className="size-4 text-primary" aria-hidden />}>
        <ReferrersField value={values.aiAssistantReferrers} onChange={set("aiAssistantReferrers")} error={errors.aiAssistantReferrers} />
      </FormCard>

      <FormCard title={t("settings.aiCrawlers.cards.robots")} icon={<FileCode className="size-4 text-primary" aria-hidden />}>
        <div id="field-robots" tabIndex={-1} className="flex flex-col gap-2 sm:col-span-2">
          <p className="text-sm text-muted-foreground">{t("settings.aiCrawlers.robotsHint")}</p>
          <pre dir="ltr" tabIndex={0} className="max-h-80 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed" aria-label="robots.txt">
            {robotsPreview}
          </pre>
        </div>
      </FormCard>

      <FormCard title={t("settings.aiCrawlers.cards.check")} icon={<Bot className="size-4 text-primary" aria-hidden />}>
        <CrawlerCheckPanel unsaved={form.dirty} />
      </FormCard>
    </SettingsFormPage>
  );
}

function BotGroupCard({ crawlerGroup, bots, onChange }: { crawlerGroup: CrawlerGroup; bots: Record<string, boolean>; onChange: (name: string, allowed: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <FormCard title={t(`settings.aiCrawlers.groups.${crawlerGroup}.title`)} icon={<Bot className="size-4 text-primary" aria-hidden />}>
      <div id={`field-bots-${crawlerGroup}`} tabIndex={-1} className="flex scroll-mt-28 flex-col gap-2 rounded-lg outline-none sm:col-span-2">
        <p className="text-sm text-muted-foreground">{t(`settings.aiCrawlers.groups.${crawlerGroup}.note`)}</p>
        <ul className="flex flex-col divide-y divide-border">
          {AI_CRAWLERS.filter((crawler) => crawler.group === crawlerGroup).map((crawler) => (
            <li key={crawler.userAgent}>
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-1">
                <span className="flex flex-col">
                  <span dir="ltr" className="font-mono text-sm font-semibold">
                    {crawler.userAgent}
                  </span>
                  <span className="text-xs text-muted-foreground">{crawler.operator}</span>
                </span>
                <Switch
                  size="touch"
                  checked={bots[crawler.userAgent] ?? false}
                  onCheckedChange={(allowed) => onChange(crawler.userAgent, allowed)}
                  aria-label={t("settings.aiCrawlers.allowBot", { name: crawler.userAgent })}
                />
              </label>
            </li>
          ))}
        </ul>
      </div>
    </FormCard>
  );
}

function ReferrersField({ value, onChange, error }: { value: string[]; onChange: (list: string[]) => void; error?: string | undefined }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const domain = text.trim().toLowerCase();
  const invalid = domain !== "" && !REFERRER_DOMAIN.test(domain);
  const full = value.length >= AI_CRAWLER_LIMITS.referrers;
  const add = () => {
    if (domain === "" || invalid || value.includes(domain)) return;
    onChange([...value, domain]);
    setText("");
  };
  return (
    <div id="field-aiAssistantReferrers" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-2 rounded-lg outline-none sm:col-span-2">
      <p className="text-sm text-muted-foreground">{t("settings.aiCrawlers.referrersHint")}</p>
      <ul className="flex flex-wrap gap-2">
        {value.map((site) => (
          <li key={site} className="flex items-center gap-1 rounded-full border border-border ps-3 text-sm" dir="ltr">
            {site}
            <button type="button" className="flex size-11 items-center justify-center rounded-full hover:text-destructive" aria-label={t("settings.aiCrawlers.removeSite", { name: site })} onClick={() => onChange(value.filter((item) => item !== site))}>
              <Trash2 className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <Label htmlFor="referrer-input">{t("settings.aiCrawlers.addSite")}</Label>
      <div className="flex gap-2">
        <Input
          id="referrer-input"
          dir="ltr"
          className="min-h-11 flex-1"
          placeholder="chatgpt.com"
          value={text}
          disabled={full}
          aria-invalid={invalid}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="outline" className="min-h-11" onClick={add} disabled={full || invalid || domain === ""}>
          <Plus className="size-4" aria-hidden />
          {t("settings.aiCrawlers.add")}
        </Button>
      </div>
      {invalid ? <p className="text-sm text-destructive">{t("settings.aiCrawlers.siteInvalid")}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
