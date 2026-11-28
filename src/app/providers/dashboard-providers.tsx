"use client";

import { useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Toaster } from "sonner";
import { createQueryClient } from "@/shared/lib/query-client";
import { I18nProvider } from "@/shared/i18n/i18n-provider";
import { TooltipProvider } from "@/shared/components/ui/tooltip";
import type { Language } from "@/shared/config/languages";

/** Everything the dashboard client app needs: server state, URL state, motion, tooltips, toasts, translations. */
export function DashboardProviders({ language, children }: { language: Language; children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <NuqsAdapter>
        <I18nProvider language={language}>
          <MotionConfig reducedMotion="user">
            <TooltipProvider>
              {children}
              <Toaster position="top-center" richColors />
            </TooltipProvider>
          </MotionConfig>
        </I18nProvider>
      </NuqsAdapter>
    </QueryClientProvider>
  );
}
