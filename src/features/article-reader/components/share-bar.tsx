"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { sendReaderEvent, type ShareChannel } from "@/shared/lib/analytics";

type Labels = { share: string; copy: string; copied: string; whatsapp: string };

/**
 * Share (R-ART-05): WhatsApp, X, copy link, then the device share sheet. Fixed to the bottom on phones,
 * beside the article on desktop. Every button is at least 44 px.
 */
export function ShareBar({ url, title, labels, contentId }: { url: string; title: string; labels: Labels; contentId: string }) {
  const [copied, setCopied] = useState(false);
  // share_click (T-GA-02): which button, for which article.
  const track = (channel: ShareChannel) => sendReaderEvent({ name: "share_click", params: { channel, content_id: contentId } });
  const encoded = encodeURIComponent(url);
  const button = "flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold";
  const copy = async () => {
    track("copy");
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard refused: the share sheet is still there.
    }
  };
  const share = () => {
    track("sheet");
    void navigator.share?.({ title, url }).catch(() => undefined);
  };
  return (
    <nav aria-label={labels.share} className="fixed inset-x-0 bottom-0 z-20 flex justify-around gap-1 border-t border-border bg-card p-2 lg:sticky lg:top-24 lg:flex-col lg:border-0 lg:bg-transparent lg:p-0">
      <a className={`${button} bg-success text-primary-foreground`} href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} rel="noopener" target="_blank" onClick={() => track("whatsapp")}>
        {labels.whatsapp}
      </a>
      <a className={`${button} border border-border`} href={`https://x.com/intent/post?url=${encoded}&text=${encodeURIComponent(title)}`} rel="noopener" target="_blank" aria-label="X" onClick={() => track("x")}>
        X
      </a>
      <button type="button" className={`${button} border border-border`} onClick={() => void copy()} aria-label={copied ? labels.copied : labels.copy}>
        {copied ? <Check className="size-4" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
      </button>
      <button type="button" className={`${button} border border-border`} onClick={share} aria-label={labels.share}>
        <Share2 className="size-4" aria-hidden />
      </button>
    </nav>
  );
}
