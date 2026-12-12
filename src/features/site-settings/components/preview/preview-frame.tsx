"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { previewMessageOf, type PreviewDraft } from "@/shared/lib/settings-preview";
import { ChoiceChips } from "../kit/choice-chips";

const WIDTHS = { phone: 390, desktop: 1280 } as const;
const HEIGHT = { phone: 560, desktop: 640 } as const;
type Device = keyof typeof WIDTHS;

/**
 * The unsaved settings shown in the real public frame (spec 08 §2.20): an iframe at 390 or 1280 px,
 * scaled down to fit, that receives the draft by postMessage. Language and theme switch here.
 */
export function PreviewFrame({ draft }: { draft: Omit<PreviewDraft, "language" | "theme"> }) {
  const { t } = useTranslation();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [device, setDevice] = useState<Device>("phone");
  const [language, setLanguage] = useState<"ar" | "en">("ar");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [boxWidth, setBoxWidth] = useState<number>(WIDTHS.phone);

  const send = useCallback(() => {
    const message = { type: "kn-preview:draft", draft: { ...draft, language, theme } as PreviewDraft };
    frameRef.current?.contentWindow?.postMessage(message, window.location.origin);
  }, [draft, language, theme]);

  useEffect(send, [send]);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source === frameRef.current?.contentWindow && previewMessageOf(event, window.location.origin)?.type === "kn-preview:ready") send();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [send]);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(entry?.contentRect.width ?? WIDTHS.phone));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const width = WIDTHS[device];
  const scale = Math.min(1, boxWidth / width);
  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <ChoiceChips id="preview-device" label={t("settings.preview.device")} value={device} onChange={setDevice} options={[{ value: "phone", label: t("settings.preview.phone") }, { value: "desktop", label: t("settings.preview.desktop") }]} />
        <ChoiceChips id="preview-language" label={t("settings.preview.language")} value={language} onChange={setLanguage} options={[{ value: "ar", label: "عربي" }, { value: "en", label: "English" }]} />
        <ChoiceChips id="preview-theme" label={t("settings.preview.theme")} value={theme} onChange={setTheme} options={[{ value: "light", label: t("settings.identity.themes.light") }, { value: "dark", label: t("settings.identity.themes.dark") }]} />
      </div>
      <div ref={boxRef} className="w-full overflow-hidden rounded-lg border border-border bg-muted" style={{ height: HEIGHT[device] * scale }}>
        <iframe
          ref={frameRef}
          src={`/dashboard/preview/${draft.kind}`}
          title={t("settings.preview.title")}
          onLoad={send}
          width={width}
          height={HEIGHT[device]}
          className="origin-top-left border-0 bg-background rtl:origin-top-right"
          style={{ transform: `scale(${scale})` }}
        />
      </div>
    </div>
  );
}
