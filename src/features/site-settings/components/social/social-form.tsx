"use client";

import { useState } from "react";
import { AtSign, Eye, MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";
import { socialValueContract, type SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import { WHATSAPP_PLACEHOLDERS } from "@/shared/vocabulary/site-navigation";
import { SOCIAL_NETWORKS, socialUrl, type SocialNetwork } from "@/shared/vocabulary/social-accounts";
import { useSettingsForm } from "../../hooks/use-settings-form";
import { clientFieldErrors, useSettingsFieldErrors, type SettingsFieldReason } from "../../hooks/use-settings-field-errors";
import { whatsappPreview } from "../../lib/whatsapp-preview";
import { SettingsFormPage } from "../kit/settings-form-page";

/** Social accounts, the WhatsApp channel per language and the WhatsApp post template (A-SITE-07, spec 08 §8.1). */
export function SocialForm({ group }: { group: SettingsGroupDto<"social"> }) {
  const { t } = useTranslation();
  const form = useSettingsForm(group);
  const { values, set } = form;
  const [clientErrors, setClientErrors] = useState<Record<string, SettingsFieldReason>>({});
  const [accountErrors, setAccountErrors] = useState<Partial<Record<SocialNetwork, boolean>>>({});
  const errors = useSettingsFieldErrors(form.error, clientErrors);

  const setAccount = (network: SocialNetwork, change: Partial<{ url: string; visible: boolean }>) => set("accounts")({ ...values.accounts, [network]: { ...values.accounts[network], ...change } });

  /** A typed handle becomes the link as soon as the field is left, so the journalist sees what is saved. */
  const tidyAccount = (network: SocialNetwork) => {
    const url = socialUrl(network, values.accounts[network].url);
    setAccountErrors((current) => ({ ...current, [network]: url === null }));
    if (url !== null && url !== values.accounts[network].url) setAccount(network, { url });
  };

  const checked = {
    ...form,
    submit: (onSaved?: () => void) => {
      const parsed = socialValueContract.safeParse(values);
      const found = parsed.success ? {} : clientFieldErrors(parsed.error.issues);
      setClientErrors(found);
      if (Object.keys(found).length === 0) form.submit(onSaved);
    },
  };

  return (
    <SettingsFormPage title={t("settings.groups.social.title")} form={checked}>
      <FormCard title={t("settings.social.cards.accounts")} icon={<AtSign className="size-4 text-primary" aria-hidden />}>
        <div id="field-accounts" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
          <p className="text-sm text-muted-foreground">{t("settings.social.accountsHint")}</p>
          <ul className="flex flex-col gap-3">
            {SOCIAL_NETWORKS.map((network) => {
              const name = t(`settings.navigation.names.${network}`);
              const invalid = accountErrors[network] === true;
              return (
                <li key={network} className="flex flex-col gap-1.5">
                  <Label htmlFor={`account-${network}`}>{name}</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id={`account-${network}`}
                      dir="ltr"
                      className="min-h-11 flex-1"
                      placeholder={t("settings.social.handlePlaceholder")}
                      value={values.accounts[network].url}
                      onChange={(event) => setAccount(network, { url: event.target.value })}
                      onBlur={() => tidyAccount(network)}
                      aria-invalid={invalid}
                      aria-describedby={invalid ? `account-${network}-error` : undefined}
                    />
                    <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                      <Switch size="touch" checked={values.accounts[network].visible} onCheckedChange={(visible) => setAccount(network, { visible })} aria-label={t("settings.social.show", { name })} />
                    </label>
                  </div>
                  {invalid ? (
                    <p id={`account-${network}-error`} className="text-sm text-destructive">
                      {t("settings.social.accountInvalid")}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {errors.accounts ? <p className="text-sm text-destructive">{errors.accounts}</p> : null}
        </div>
      </FormCard>

      <FormCard title={t("settings.social.cards.whatsapp")} icon={<MessageCircle className="size-4 text-primary" aria-hidden />}>
        <div id="field-whatsappChannel" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
          {(["ar", "en"] as const).map((language) => (
            <div key={language} className="flex flex-col gap-1.5">
              <Label htmlFor={`channel-${language}`}>{t(`settings.social.channel.${language}`)}</Label>
              <Input
                id={`channel-${language}`}
                dir="ltr"
                inputMode="url"
                placeholder="https://whatsapp.com/channel/…"
                className="min-h-11"
                value={values.whatsappChannel[language]}
                onChange={(event) => set("whatsappChannel")({ ...values.whatsappChannel, [language]: event.target.value })}
                aria-invalid={Boolean(errors.whatsappChannel)}
              />
              {language === "en" ? <p className="text-sm text-muted-foreground">{t("settings.social.channelFallback")}</p> : null}
            </div>
          ))}
          {errors.whatsappChannel ? <p className="text-sm text-destructive">{errors.whatsappChannel}</p> : null}
        </div>

        <div id="field-whatsappTemplate" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-1.5 rounded-lg outline-none sm:col-span-2">
          <Label htmlFor="whatsapp-template">{t("settings.social.template")}</Label>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("settings.social.placeholders")}>
            {WHATSAPP_PLACEHOLDERS.map((name) => (
              <button
                key={name}
                type="button"
                className="min-h-11 rounded-full border border-border px-4 font-mono text-sm hover:border-primary"
                onClick={() => set("whatsappTemplate")(`${values.whatsappTemplate}{${name}}`)}
              >
                {`{${name}}`}
              </button>
            ))}
          </div>
          <Textarea
            id="whatsapp-template"
            dir="auto"
            rows={6}
            maxLength={1000}
            value={values.whatsappTemplate}
            onChange={(event) => set("whatsappTemplate")(event.target.value)}
            aria-invalid={Boolean(errors.whatsappTemplate)}
            aria-describedby="whatsapp-template-note"
          />
          <p id="whatsapp-template-note" className={errors.whatsappTemplate ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
            {errors.whatsappTemplate ?? t("settings.social.templateHint")}
          </p>
        </div>
      </FormCard>

      <FormCard title={t("settings.social.cards.preview")} icon={<Eye className="size-4 text-primary" aria-hidden />}>
        <p className="sm:col-span-2 max-w-md whitespace-pre-wrap rounded-lg bg-muted p-4 text-sm" dir="auto" data-testid="whatsapp-preview">
          {whatsappPreview(values.whatsappTemplate, {
            title: t("settings.social.sample.title"),
            points: t("settings.social.sample.points"),
            link: "https://…/ar/articles/…",
          })}
        </p>
      </FormCard>
    </SettingsFormPage>
  );
}
