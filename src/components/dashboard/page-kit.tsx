"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Shared building blocks for the dashboard pages.
 *
 * Results, Course Structure and Faculty settled on one visual idiom - a glass
 * panel on the dark surface, an icon-tinted header, tabular-nums stat tiles and
 * status colour that always ships with an icon. These primitives carry that
 * idiom so the remaining pages do not each re-invent it.
 */

// Validated against the dark chart surface (#1a1a19) with the dataviz six-checks:
// lightness band, chroma floor, CVD separation, normal-vision floor, contrast.
export const ACCENT = "#3b82f6";
export const CRITICAL = "#ef4444";

export type Tone = "default" | "good" | "warning" | "critical";

const TONE_STYLES: Record<Tone, { fg: string; bg: string; ring: string }> = {
  default: { fg: "text-blue-400", bg: "bg-blue-500/10", ring: "ring-blue-500/20" },
  good: { fg: "text-emerald-400", bg: "bg-emerald-500/10", ring: "ring-emerald-500/20" },
  warning: { fg: "text-amber-400", bg: "bg-amber-500/10", ring: "ring-amber-500/20" },
  critical: { fg: "text-red-400", bg: "bg-red-500/10", ring: "ring-red-500/20" },
};

type IconType = React.ComponentType<{ className?: string }>;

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
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-blue-500/10 shrink-0">
          <Icon className="h-6 w-6 text-blue-500" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-white dark:text-white light:text-gray-900">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-gray-400 dark:text-gray-400 light:text-gray-600 mt-0.5">
              {subtitle}
            </p>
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
}: {
  icon: IconType;
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: Tone;
}) {
  return (
    <div className="glass rounded-xl p-5">
      <div className="flex items-center gap-2 text-gray-400 text-xs mb-2">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <div
        className={cn(
          "text-2xl font-bold tabular-nums leading-none",
          tone === "default" ? "text-white dark:text-white light:text-gray-900" : TONE_STYLES[tone].fg
        )}
      >
        {value}
      </div>
      {hint && <p className="text-[11px] text-gray-500 mt-2">{hint}</p>}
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
    <div className={cn("glass rounded-xl", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            {Icon && <Icon className="h-4 w-4 text-gray-400 shrink-0" />}
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white dark:text-white light:text-gray-900 truncate">
                {title}
              </h2>
              {subtitle && <p className="text-xs text-gray-500 truncate">{subtitle}</p>}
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
    <div className="glass rounded-xl p-10 text-center">
      <div className="inline-flex p-3 rounded-full bg-white/5 mb-4">
        <Icon className="h-6 w-6 text-gray-500" />
      </div>
      <p className="text-white dark:text-white light:text-gray-900 font-medium">{title}</p>
      {body && <p className="text-sm text-gray-400 mt-1 max-w-md mx-auto">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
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
    <div className={cn("glass rounded-xl p-5 ring-1 flex gap-4", styles.ring)}>
      <div className={cn("p-2 rounded-lg h-fit shrink-0", styles.bg)}>
        <Icon className={cn("h-5 w-5", styles.fg)} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("font-semibold text-sm", styles.fg)}>{title}</p>
        {body && (
          <div className="text-sm text-gray-400 dark:text-gray-400 light:text-gray-600 mt-1">
            {body}
          </div>
        )}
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
      className={cn(
        "px-3 py-2 rounded-lg border text-left transition-colors flex items-center gap-2",
        active
          ? "bg-blue-600 text-white border-blue-600"
          : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
      )}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0" />}
      <span>
        <span className="block text-sm font-medium leading-tight">{label}</span>
        {sub && (
          <span
            className={cn(
              "block text-[11px] tabular-nums",
              active ? "text-white/70" : "text-gray-500"
            )}
          >
            {sub}
          </span>
        )}
      </span>
    </button>
  );
}
