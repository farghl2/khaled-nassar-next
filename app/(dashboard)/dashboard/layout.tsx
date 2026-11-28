import type { Metadata } from "next";
import "@/app/styles/index.css";
import { fontVariables } from "@/app/fonts";
import { DashboardProviders } from "@/app/providers/dashboard-providers";

export const metadata: Metadata = { title: "لوحة التحكم", robots: { index: false, follow: false } };

/** Root layout of the dashboard: Arabic first, light theme only, client providers. */
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <html lang="ar" dir="rtl" className={fontVariables} data-theme="light">
      <body className="min-h-dvh font-sans antialiased">
        <DashboardProviders language="ar">{children}</DashboardProviders>
      </body>
    </html>
  );
}
