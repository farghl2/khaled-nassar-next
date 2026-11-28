import type { Transition, Variants } from "motion/react";

/** All motion presets live here (CLAUDE.md Rule 11). Animate opacity and transform only. */
export const TRANSITIONS = {
  quick: { duration: 0.15, ease: "easeOut" },
  standard: { duration: 0.25, ease: [0.2, 0, 0, 1] },
} satisfies Record<string, Transition>;

export const VARIANTS = {
  fadeUp: { hidden: { opacity: 0, y: 8 }, visible: { opacity: 1, y: 0, transition: TRANSITIONS.standard } },
  fade: { hidden: { opacity: 0 }, visible: { opacity: 1, transition: TRANSITIONS.quick } },
} satisfies Record<string, Variants>;
