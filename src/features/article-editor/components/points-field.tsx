"use client";

import { Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Field } from "./field";

const MAX_POINTS = 4;

/** "What happened": 2 to 4 separate point inputs with "Add point" (A-ART-12). */
export function PointsField({ points, readOnly, error, onChange }: { points: string[]; readOnly: boolean; error?: string; onChange: (points: string[]) => void }) {
  const { t } = useTranslation();
  const rows = points.length >= 2 ? points : [...points, ...Array(2 - points.length).fill("")];
  const set = (index: number, value: string) => onChange(rows.map((point, i) => (i === index ? value : point)));
  const filled = rows.filter((point) => point.trim()).length;

  return (
    <Field id="whatHappened.0" label={t("editor.fields.whatHappened")} required hint={t("editor.hints.whatHappened")} error={error} count={{ length: filled, min: 2, max: MAX_POINTS }}>
      <ol className="flex flex-col gap-2">
        {rows.map((point, index) => (
          <li key={index} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-center text-sm text-muted-foreground">{index + 1}</span>
            <Input
              id={`whatHappened.${index}`}
              dir="auto"
              value={point}
              readOnly={readOnly}
              maxLength={240}
              placeholder={t("editor.placeholders.point")}
              className="min-h-11"
              onChange={(event) => set(index, event.target.value)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 shrink-0"
              disabled={readOnly || rows.length <= 2}
              aria-label={t("editor.actions.removePoint")}
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
            >
              <X className="size-4" aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      {rows.length < MAX_POINTS && !readOnly ? (
        <Button type="button" variant="outline" size="sm" className="min-h-11 self-start" onClick={() => onChange([...rows, ""])}>
          <Plus className="size-4" aria-hidden />
          {t("editor.actions.addPoint")}
        </Button>
      ) : null}
    </Field>
  );
}
