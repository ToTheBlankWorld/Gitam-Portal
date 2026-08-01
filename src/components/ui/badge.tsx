import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 shadow-sm",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-gradient-to-b from-primary to-primary/90 text-primary-foreground shadow-md hover:shadow-lg hover:-translate-y-0.5",
        secondary:
          "border-transparent bg-gradient-to-b from-secondary to-secondary/90 text-secondary-foreground shadow-sm hover:shadow-md hover:-translate-y-0.5",
        destructive:
          "border-transparent bg-gradient-to-b from-destructive to-destructive/90 text-destructive-foreground shadow-md hover:shadow-lg hover:-translate-y-0.5",
        outline: "text-foreground border-border/50 shadow-sm",
        success:
          "border-transparent bg-gradient-to-b from-green-500/90 to-green-600/90 text-foreground shadow-md",
        warning:
          "border-transparent bg-gradient-to-b from-yellow-500/90 to-yellow-600/90 text-foreground shadow-md",
        danger:
          "border-transparent bg-gradient-to-b from-red-500/90 to-red-600/90 text-white shadow-md",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
