"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Shared building blocks for the dashboard pages.
 *
 * Every page renders through these, so the visual language is defined once:
 * midnight glass panels, an icon-tinted header, tabular stat tiles, and status
 * colour that always ships alongside an icon rather than carrying meaning alone.
 *
 * Colours come from the theme tokens (primary/muted-foreground/border) instead
 * of hardcoded greys, so light mode is a real theme rather than a set of
 * per-element overrides.
 */

// Validated against the dark chart surface with the dataviz six-checks:
// lightness band, chroma floor, CVD separation, normal-vision floor, contrast.
export const ACCENT = "#3b82f6";
export const CRITICAL = "#ef4444";

export type Tone = "default" | "good" | "warning" | "critical";

const TONE_STYLES: Record<Tone, { fg: string; bg: string; ring: string }> = {
  default: { fg: "text-primary", bg: "bg-primary/10", ring: "ring-primary/20" },
  good: { fg: "text-emerald-400", bg: "bg-emerald-500/10", ring: "ring-emerald-500/20" },
  warning: { fg: "text-amber-400", bg: "bg-amber-500/10", ring: "ring-amber-500/20" },
  critical: { fg: "text-red-400", bg: "bg-red-500/10", ring: "ring-red-500/20" },
};

type IconType = React.ComponentType<{ className?: string }>;

/** Cascades children in without JS - see `.rise-in` in globals.css. */
export function Stagger({
  index,
  className,
  children,
}: {
  index: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn("rise-in", className)}
      style={{ "--stagger-index": index } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  children,
}: {
  icon: IconType;
  title: string;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="relative shrink-0">
          <div className="absolute inset-0 rounded-2xl bg-primary/25 blur-lg" aria-hidden="true" />
          <div className="relative grid place-items-center h-11 w-11 rounded-2xl bg-primary/10 ring-1 ring-primary/25">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        </div>
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold tracking-tight truncate">{title}</h2>
          {subtitle && (
            <p className="text-sm text-muted-foreground mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
      </div>
      {children && <div className="flex items-center gap-2 shrink-0">{children}</div>}
    </div>
  );
}

export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  tone = "default",
  featured,
  index,
}: {
  icon: IconType;
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: Tone;
  /** Hero stat - larger numeral and a live beam border. */
  featured?: boolean;
  index?: number;
}) {
  const styles = TONE_STYLES[tone];

  return (
    <div
      className={cn(
        "glass-card group relative overflow-hidden p-5",
        featured && "beam-border",
        index !== undefined && "rise-in"
      )}
      style={index !== undefined ? ({ "--stagger-index": index } as React.CSSProperties) : undefined}
    >
      {/* Corner wash that warms on hover. */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl transition-opacity duration-300",
          styles.bg,
          featured ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        )}
      />

      <div className="relative flex items-center gap-2 text-xs text-muted-foreground mb-3">
        <Icon className={cn("h-4 w-4", tone !== "default" && styles.fg)} />
        {label}
      </div>

      <div
        className={cn(
          "relative font-semibold tnum leading-none tracking-tight",
          featured ? "text-4xl" : "text-2xl",
          tone === "default" ? "text-foreground" : styles.fg
        )}
      >
        {value}
      </div>

      {hint && <p className="relative text-[11px] text-muted-foreground/80 mt-2.5">{hint}</p>}
    </div>
  );
}

export function Panel({
  icon: Icon,
  title,
  subtitle,
  action,
  className,
  bodyClassName,
  children,
}: {
  icon?: IconType;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("glass", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {Icon && (
              <span className="grid place-items-center h-7 w-7 rounded-lg bg-primary/10 shrink-0">
                <Icon className="h-3.5 w-3.5 text-primary" />
              </span>
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight truncate">{title}</h3>
              {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
            </div>
          </div>
          {action}
        </div>
      )}
      <div className={cn(title || action ? "px-5 pb-5" : "p-5", bodyClassName)}>{children}</div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: IconType;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="glass p-12 text-center">
      <div className="relative inline-grid place-items-center mb-5">
        <div className="absolute inset-0 rounded-full bg-primary/20 blur-xl" aria-hidden="true" />
        <div className="relative grid place-items-center h-14 w-14 rounded-full bg-white/[0.04] ring-1 ring-border/60">
          <Icon className="h-6 w-6 text-muted-foreground" />
        </div>
      </div>
      <p className="font-medium">{title}</p>
      {body && <p className="text-sm text-muted-foreground mt-1.5 max-w-md mx-auto">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Status panel - colour never carries meaning alone, it always has an icon and a label. */
export function NoticePanel({
  tone,
  icon: Icon,
  title,
  body,
  action,
}: {
  tone: Exclude<Tone, "default">;
  icon: IconType;
  title: string;
  body?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const styles = TONE_STYLES[tone];
  return (
    <div className={cn("glass p-5 ring-1 flex gap-4", styles.ring)}>
      <div className={cn("grid place-items-center h-9 w-9 rounded-xl shrink-0", styles.bg)}>
        <Icon className={cn("h-4.5 w-4.5", styles.fg)} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("font-semibold text-sm", styles.fg)}>{title}</p>
        {body && <div className="text-sm text-muted-foreground mt-1">{body}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

/** Segmented selector used for semesters, tabs and filters. */
export function Pill({
  active,
  onClick,
  label,
  sub,
  icon: Icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  sub?: string;
  icon?: IconType;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "px-3.5 py-2 rounded-xl border text-left transition-all duration-200 flex items-center gap-2",
        active
          ? "bg-primary/15 text-primary border-primary/40 shadow-glow"
          : "bg-white/[0.03] text-muted-foreground border-border/60 hover:text-foreground hover:bg-white/[0.06] hover:border-border"
      )}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0" />}
      <span>
        <span className="block text-sm font-medium leading-tight">{label}</span>
        {sub && (
          <span className={cn("block text-[11px] tnum", active ? "text-primary/70" : "text-muted-foreground/70")}>
            {sub}
          </span>
        )}
      </span>
    </button>
  );
}
