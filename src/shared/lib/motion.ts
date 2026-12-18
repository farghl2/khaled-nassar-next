import type { Transition, Variants } from "motion/react";

/** All motion presets live here (CLAUDE.md Rule 11). Animate opacity and transform only. */
export const TRANSITIONS = {
  quick: { duration: 0.15, ease: "easeOut" },
  standard: { duration: 0.25, ease: [0.2, 0, 0, 1] },
  /** A soft spring for things that land: a chosen image, a done tick. */
  spring: { type: "spring", stiffness: 320, damping: 24 },
  /** A slow, endless bob for an icon that invites a drop. */
  float: { duration: 2.4, ease: "easeInOut", repeat: Infinity },
} satisfies Record<string, Transition>;

export const VARIANTS = {
  fadeUp: { hidden: { opacity: 0, y: 8 }, visible: { opacity: 1, y: 0, transition: TRANSITIONS.standard } },
  fade: { hidden: { opacity: 0 }, visible: { opacity: 1, transition: TRANSITIONS.quick } },
  /** Grows in from small; for a preview or a success tick. */
  pop: { hidden: { opacity: 0, scale: 0.85 }, visible: { opacity: 1, scale: 1, transition: TRANSITIONS.spring } },
  /** One step of a flow swapping for the next: in from below, out upwards. */
  step: {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: TRANSITIONS.standard },
    exit: { opacity: 0, y: -8, transition: TRANSITIONS.quick },
  },
  /** A drop zone at rest, and lifted while a file is dragged over it. */
  dropZone: {
    idle: { scale: 1, transition: TRANSITIONS.spring },
    dragging: { scale: 1.02, transition: TRANSITIONS.spring },
  },
  /** The drop zone's icon: bobs at rest, jumps up while a file is over the zone. */
  dropIcon: {
    idle: { y: [0, -4, 0], transition: TRANSITIONS.float },
    dragging: { y: -8, scale: 1.1, transition: TRANSITIONS.spring },
  },
} satisfies Record<string, Variants>;
