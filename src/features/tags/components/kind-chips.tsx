"use client";

import { useTranslation } from "react-i18next";
import { TAG_KIND_VALUES, type TagKindDto } from "@/shared/contracts/tags.contract";
import { TAG_KIND_ICONS } from "./tag-kind-badge";

interface KindChipsProps {
  label: string;
  value: TagKindDto | undefined;
  onChange: (kind: TagKindDto | undefined) => void;
  /** The list filter offers "All"; the form doesn't. */
  withAll?: boolean;
  plural?: boolean;
}

/** Segmented chips for the four kinds (A-FORM-01: 2–5 choices are chips, not a dropdown). 44 px targets. */
export function KindChips({ label, value, onChange, withAll, plural }: KindChipsProps) {
  const { t } = useTranslation();
  const chip = "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm aria-checked:border-primary aria-checked:bg-primary-soft aria-checked:font-semibold aria-checked:text-primary";
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {withAll ? (
        <button type="button" role="radio" aria-checked={value === undefined} className={chip} onClick={() => onChange(undefined)}>
          {t("taxonomy.tags.all")}
        </button>
      ) : null}
      {TAG_KIND_VALUES.map((kind) => {
        const Icon = TAG_KIND_ICONS[kind];
        return (
          <button key={kind} type="button" role="radio" aria-checked={value === kind} className={chip} onClick={() => onChange(kind)}>
            <Icon className="size-4" aria-hidden />
            {plural ? t(`taxonomy.tags.kindsPlural.${kind}`) : t(`taxonomy.tags.kinds.${kind}`)}
          </button>
        );
      })}
    </div>
  );
}
