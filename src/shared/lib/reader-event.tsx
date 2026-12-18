"use client";

import { useEffect, type ComponentProps } from "react";
import { sendReaderEvent, type ReaderEvent } from "./analytics";

/** Sends one reader event when shown, e.g. `site_search` with the results (T-GA-02). Renders nothing. */
export function ReaderEventOnShow({ event }: { event: ReaderEvent }) {
  const key = JSON.stringify(event);
  useEffect(() => {
    sendReaderEvent(JSON.parse(key) as ReaderEvent);
  }, [key]);
  return null;
}

/** A plain link that also sends a reader event when used, e.g. `whatsapp_join_click` (T-GA-02). */
export function TrackedLink({ event, onClick, ...props }: ComponentProps<"a"> & { event: ReaderEvent }) {
  return (
    <a
      {...props}
      onClick={(clickEvent) => {
        sendReaderEvent(event);
        onClick?.(clickEvent);
      }}
    />
  );
}
