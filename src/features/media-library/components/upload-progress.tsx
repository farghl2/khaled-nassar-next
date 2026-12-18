"use client";

import { motion } from "motion/react";
import { TRANSITIONS } from "@/shared/lib/motion";

/** A thin bar that fills from the start edge; animated by scale, not width (Rule 11). */
export function UploadProgress({ value, label }: { value: number; label: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <motion.div
        className="h-full w-full origin-left bg-primary rtl:origin-right"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: value / 100 }}
        transition={TRANSITIONS.standard}
      />
    </div>
  );
}
