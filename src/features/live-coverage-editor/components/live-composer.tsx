"use client";

import { useState } from "react";
import { CloudOff, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";
import { useLiveComposer } from "../hooks/use-live-composer";
import { LIVE_LIMITS } from "../lib/live-time";
import type { LiveEditorSlots } from "../types/live-editor.types";
import { ComposerPhoto } from "./composer-photo";

/**
 * The console's composer (F-J10): text, "Key" switch, a photo from the camera or the gallery, Post. Without a
 * signal the update waits on the phone and goes when the connection returns.
 */
export function LiveComposer({ coverageId, uploadImage }: { coverageId: string; uploadImage: LiveEditorSlots["uploadImage"] }) {
  const { t } = useTranslation();
  const { submit, waiting, sending } = useLiveComposer(coverageId, uploadImage);
  const [text, setText] = useState("");
  const [isKey, setIsKey] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const empty = text.trim().length === 0;

  const post = async () => {
    if (empty) return;
    const draft = { text: text.trim(), isKey, ...(photo ? { image: photo, imageName: photo.name } : {}) };
    setText("");
    setIsKey(false);
    setPhoto(null);
    await submit(draft);
  };

  return (
    <section aria-labelledby="live-composer-title" className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <h2 id="live-composer-title" className="text-base font-semibold">
        {t("liveEditor.composer.title")}
      </h2>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="live-text" className="sr-only">
          {t("liveEditor.composer.textLabel")}
        </Label>
        <Textarea id="live-text" rows={4} value={text} placeholder={t("liveEditor.composer.placeholder")} onChange={(event) => setText(event.target.value.slice(0, LIVE_LIMITS.text))} aria-describedby="live-text-count" />
        <span id="live-text-count" className="self-end text-xs text-muted-foreground">
          {text.length}/{LIVE_LIMITS.text}
        </span>
      </div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor="live-key">{t("liveEditor.composer.key")}</Label>
        <Switch id="live-key" checked={isKey} onCheckedChange={setIsKey} />
      </div>
      <ComposerPhoto photo={photo} onChange={setPhoto} />
      {waiting.length > 0 ? (
        <p role="status" className="flex items-center gap-2 rounded-md bg-warning-soft p-2 text-sm text-foreground">
          <CloudOff className="size-4 shrink-0 text-warning" aria-hidden />
          {sending ? t("liveEditor.composer.sending") : t("liveEditor.composer.waiting", { count: waiting.length })}
        </p>
      ) : null}
      <div className="sticky bottom-0 -mx-4 border-t border-border bg-card px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:p-0">
        <Button type="button" className="min-h-11 w-full sm:w-auto" disabled={empty} onClick={() => void post()}>
          <Send className="size-4" aria-hidden />
          {t("liveEditor.composer.post")}
        </Button>
      </div>
    </section>
  );
}
