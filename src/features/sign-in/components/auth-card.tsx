"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Newspaper, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { VARIANTS } from "@/shared/lib/motion";

interface AuthCardProps {
  title: string;
  subtitle: string;
  step?: 1 | 2 | 3;
  children: ReactNode;
}

/** Modern split-screen editorial shell for all dashboard sign-in steps (RTL, responsive down to 390px). */
export function AuthCard({ title, subtitle, step, children }: AuthCardProps) {
  const { t } = useTranslation();

  return (
    <div className="grid min-h-dvh w-full bg-background lg:grid-cols-[1.05fr_1fr]">
      {/* Editorial Brand Panel (desktop) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.28) 0%, transparent 45%), radial-gradient(circle at 80% 85%, rgba(226,176,100,0.35) 0%, transparent 50%)",
          }}
        />

        <div className="relative flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary-foreground/15 ring-1 ring-primary-foreground/25 backdrop-blur-xs">
            <Newspaper className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col">
            <span className="font-display text-base font-bold">{t("site.name")}</span>
            <span className="text-xs text-primary-foreground/75">{t("auth.brand.badge")}</span>
          </div>
        </div>

        <div className="relative max-w-md space-y-5">
          <div className="h-1 w-12 rounded-full bg-accent" aria-hidden />
          <h2 className="font-display text-3xl font-bold leading-snug">{t("dashboard.title")}</h2>
          <p className="text-base leading-relaxed text-primary-foreground/85">{t("site.statement")}</p>
        </div>

        <div className="relative flex items-center gap-2.5 rounded-xl bg-primary-foreground/10 px-4 py-3 text-xs text-primary-foreground/90 ring-1 ring-primary-foreground/15 backdrop-blur-xs">
          <ShieldCheck className="size-4 shrink-0 text-accent-soft" aria-hidden />
          <span>{t("auth.brand.securityNote")}</span>
        </div>
      </aside>

      {/* Form Panel */}
      <main className="flex min-h-dvh flex-col justify-center px-4 py-10 sm:px-8">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={VARIANTS.fadeUp}
          className="mx-auto w-full max-w-md"
        >
          {/* Compact mobile brand header */}
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Newspaper className="size-5" aria-hidden />
            </span>
            <div className="flex flex-col">
              <span className="font-display text-sm font-bold text-foreground">{t("site.name")}</span>
              <span className="text-xs text-muted-foreground">{t("dashboard.title")}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            {step ? (
              <div className="mb-5 flex items-center gap-1.5" aria-hidden>
                {[1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={
                      index <= step
                        ? "h-1.5 flex-1 rounded-full bg-primary transition-colors"
                        : "h-1.5 flex-1 rounded-full bg-muted"
                    }
                  />
                ))}
              </div>
            ) : null}

            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
