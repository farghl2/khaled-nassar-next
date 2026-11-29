"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeOff, Wand2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/utils/cn";
import { evaluatePasswordStrength, generateStrongPassword } from "../lib/password-strength";

interface PasswordFieldWithGeneratorProps {
  id: string;
  label: string;
  value: string;
  email?: string;
  error?: string;
  onChange: (value: string) => void;
}

export function PasswordFieldWithGenerator({ id, label, value, email = "", error, onChange }: PasswordFieldWithGeneratorProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  const strength = evaluatePasswordStrength(value, email);

  async function handleCopy() {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleGenerate() {
    onChange(generateStrongPassword());
    setVisible(true);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <div className="flex items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={handleGenerate}>
            <Wand2 className="size-3.5" aria-hidden />
            {t("team.create.generatePassword")}
          </Button>
          {value ? (
            <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
              {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? t("team.create.copiedPassword") : t("team.create.copyPassword")}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          dir="ltr"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("placeholders.enter", { field: label })}
          aria-invalid={Boolean(error)}
          className="pe-10 font-mono"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? t("team.create.hidePassword") : t("team.create.showPassword")}
          className="absolute end-2 top-1/2 -translate-y-1/2"
        >
          {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </Button>
      </div>

      {strength.level !== "empty" ? (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="grid flex-1 grid-cols-3 gap-1">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={cn(
                    "h-1.5 rounded-full bg-muted",
                    strength.score >= step && strength.level === "weak" && "bg-destructive",
                    strength.score >= step && strength.level === "fair" && "bg-warning",
                    strength.score >= step && strength.level === "strong" && "bg-success",
                  )}
                />
              ))}
            </div>
            <span className="text-xs font-medium text-muted-foreground">{t(`team.create.strength.${strength.level}`)}</span>
          </div>
          {strength.problems.length > 0 ? (
            <p className="text-xs text-destructive">
              {strength.problems.map((p) => t(`team.create.strength.${p}`)).join(" · ")}
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
