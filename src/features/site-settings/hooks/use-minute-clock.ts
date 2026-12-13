"use client";

import { useEffect, useState } from "react";

/** The time now, updated every minute; null until the page runs in the browser (no server/client mismatch). */
export function useMinuteClock(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60_000);
    return () => (window.clearTimeout(first), window.clearInterval(timer));
  }, []);
  return now;
}
