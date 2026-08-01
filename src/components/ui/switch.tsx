"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

/**
 * Toggle switch. @radix-ui/react-switch was already a dependency but had no
 * component, so every toggle in the app was hand-rolled from divs - none of
 * them keyboard-operable or announced to screen readers. Radix gives both.
 */
const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      "peer inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent",
      "transition-colors duration-200 ease-out",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      "disabled:cursor-not-allowed disabled:opacity-45",
      "data-[state=checked]:bg-primary data-[state=checked]:shadow-glow",
      "data-[state=unchecked]:bg-foreground/[0.12] data-[state=unchecked]:border-border/60",
      className
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb
      className={cn(
        "pointer-events-none block h-5 w-5 rounded-full bg-white shadow-md ring-0",
        "transition-transform duration-200 ease-out",
        "data-[state=checked]:translate-x-[22px] data-[state=unchecked]:translate-x-0.5",
        "motion-reduce:transition-none"
      )}
    />
  </SwitchPrimitive.Root>
));
Switch.displayName = SwitchPrimitive.Root.displayName;

export { Switch };
