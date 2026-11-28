import type ar from "@/shared/locales/ar.json";

// Typed translation keys: t("home.comingSoon") is checked against ar.json.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof ar };
  }
}
