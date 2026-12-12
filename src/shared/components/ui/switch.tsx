"use client"

import * as React from "react"
import { cn } from "@/shared/utils/cn"
import { Switch as SwitchPrimitive } from "radix-ui"

function Switch({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  /** "touch": the same look inside a 44 × 44 px hit area (R-UX-01), for settings rows. */
  size?: "sm" | "default" | "touch"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch inline-flex shrink-0 items-center rounded-full border border-transparent shadow-xs transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[size=default]:h-[1.15rem] data-[size=default]:w-8 data-[size=sm]:h-3.5 data-[size=sm]:w-6 data-[size=default]:data-[state=checked]:bg-primary data-[size=sm]:data-[state=checked]:bg-primary data-[size=default]:data-[state=unchecked]:bg-input data-[size=sm]:data-[state=unchecked]:bg-input dark:data-[size=default]:data-[state=unchecked]:bg-input/80 dark:data-[size=sm]:data-[state=unchecked]:bg-input/80",
        // The touch size draws the track as a pseudo-element, so the button itself is the 44 px target.
        "data-[size=touch]:relative data-[size=touch]:h-11 data-[size=touch]:w-14 data-[size=touch]:bg-transparent data-[size=touch]:px-3 data-[size=touch]:shadow-none data-[size=touch]:before:absolute data-[size=touch]:before:inset-x-3 data-[size=touch]:before:top-1/2 data-[size=touch]:before:h-[1.15rem] data-[size=touch]:before:-translate-y-1/2 data-[size=touch]:before:rounded-full data-[size=touch]:before:shadow-xs data-[size=touch]:data-[state=checked]:before:bg-primary data-[size=touch]:data-[state=unchecked]:before:bg-input dark:data-[size=touch]:data-[state=unchecked]:before:bg-input/80",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none relative block rounded-full bg-background ring-0 transition-transform group-data-[size=default]/switch:size-4 group-data-[size=touch]/switch:size-4 group-data-[size=sm]/switch:size-3 data-[state=checked]:translate-x-[calc(100%-2px)] rtl:data-[state=checked]:-translate-x-[calc(100%-2px)] data-[state=unchecked]:translate-x-0 dark:data-[state=checked]:bg-primary-foreground dark:data-[state=unchecked]:bg-foreground"
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
