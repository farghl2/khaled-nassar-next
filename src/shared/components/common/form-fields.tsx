"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";

/** A titled card of fields (A-FORM-01: fields grouped in cards, one column on phones). */
export function FormCard({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      {/* min-w-0 on every field: a grid item is otherwise as wide as its widest unbreakable text (a truncated URL), which pushes the page sideways on phones. */}
      <CardContent className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">{children}</CardContent>
    </Card>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  optional?: boolean;
  ltr?: boolean;
  multiline?: boolean;
  hint?: string;
}

/** Label above, "(optional)" when optional, error under the field. */
export function TextField({ id, label, value, onChange, error, optional, ltr, multiline, hint }: TextFieldProps) {
  const { t } = useTranslation();
  const common = {
    id,
    value,
    dir: ltr ? "ltr" : undefined,
    className: `${ltr ? "ltr " : ""}min-h-11 sm:min-h-9`,
    placeholder: t("placeholders.enter", { field: label }),
    "aria-invalid": Boolean(error),
    "aria-describedby": error || hint ? `${id}-note` : undefined,
  };
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label} {optional ? <span className="font-normal text-muted-foreground">{t("taxonomy.optional")}</span> : null}
      </Label>
      {multiline ? (
        <Textarea {...common} rows={3} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input {...common} onChange={(event) => onChange(event.target.value)} />
      )}
      {error || hint ? (
        <p id={`${id}-note`} className={`text-xs ${error ? "text-destructive" : "text-muted-foreground"}`}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}
