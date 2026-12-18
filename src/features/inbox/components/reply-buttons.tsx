"use client";

import { Mail, MessageCircle, Phone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";

/** Email / WhatsApp / Call from the message's own reply links (spec 09 §2.7); the reply goes from staff's own apps. */
export function ReplyButtons({ links }: { links: { email?: string; whatsapp?: string; call?: string } }) {
  const { t } = useTranslation();
  const buttons = [
    { key: "email", href: links.email, icon: Mail, label: t("contactMessages.reply.email") },
    { key: "whatsapp", href: links.whatsapp, icon: MessageCircle, label: t("contactMessages.reply.whatsapp") },
    { key: "call", href: links.call, icon: Phone, label: t("contactMessages.reply.call") },
  ].filter((button) => button.href);
  if (buttons.length === 0) return <p className="text-sm text-muted-foreground">{t("contactMessages.reply.none")}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {buttons.map(({ key, href, icon: Icon, label }) => (
        <Button key={key} asChild variant="outline" className="min-h-11">
          <a href={href} target={key === "whatsapp" ? "_blank" : undefined} rel={key === "whatsapp" ? "noopener noreferrer" : undefined}>
            <Icon className="size-4" aria-hidden />
            {label}
          </a>
        </Button>
      ))}
    </div>
  );
}
