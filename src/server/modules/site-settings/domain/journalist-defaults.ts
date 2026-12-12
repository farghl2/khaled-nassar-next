import type { Bilingual } from "./settings-group";

/** Who writes the site, as the About settings will hold it (spec 08 §6). Used until slice 6 adds them. */
export const JOURNALIST_DEFAULTS: { name: Bilingual; jobTitle: Bilingual; shortBio: Bilingual; specialities: { ar: string[]; en: string[] } } = {
  name: { ar: "خالد نصار", en: "Khaled Nassar" },
  jobTitle: { ar: "صحفي كويتي", en: "Kuwaiti journalist" },
  shortBio: { ar: "", en: "" },
  specialities: { ar: [], en: [] },
};
