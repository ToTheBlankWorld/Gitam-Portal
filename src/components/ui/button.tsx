import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * Buttons press *down*, they do not jump up. The previous variants used
 * `hover:-translate-y-1.5` (6px), which made every button leap on hover and
 * nudged the surrounding layout. Depth now comes from a top highlight, a soft
 * shadow, and a 1px active press.
 */
const buttonVariants = cva(
  cn(
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl",
    "text-sm font-medium tracking-tight",
    "transition-[background-color,box-shadow,transform,border-color,color] duration-200 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-45",
    "active:translate-y-px",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
    "motion-reduce:transition-none motion-reduce:active:translate-y-0"
  ),
  {
    variants: {
      variant: {
        default: cn(
          "bg-primary text-primary-foreground",
          "shadow-[inset_0_1px_0_0_rgb(255_255_255/0.18),0_1px_2px_0_rgb(0_0_0/0.35)]",
          "hover:bg-primary/90 hover:shadow-glow",
          "active:bg-primary/95"
        ),
        destructive: cn(
          "bg-destructive text-destructive-foreground",
          "shadow-[inset_0_1px_0_0_rgb(255_255_255/0.18),0_1px_2px_0_rgb(0_0_0/0.35)]",
          "hover:bg-destructive/90 hover:shadow-[0_0_0_1px_rgb(239_68_68/0.25),0_8px_30px_-12px_rgb(239_68_68/0.55)]"
        ),
        outline: cn(
          "border border-border bg-transparent text-foreground",
          "hover:bg-foreground/[0.06] hover:border-primary/40"
        ),
        secondary: cn(
          "bg-secondary text-secondary-foreground border border-border/60",
          "hover:bg-secondary/80"
        ),
        ghost: "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline active:translate-y-0",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-9 rounded-lg px-3.5 text-xs",
        lg: "h-12 rounded-2xl px-8 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
