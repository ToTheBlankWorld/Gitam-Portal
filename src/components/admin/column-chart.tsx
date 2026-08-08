"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Single-series column chart - change over ordered time buckets.
 *
 * Drawn as SVG with a real value scale rather than percentage-height divs: a
 * `height: n%` bar inside an auto-height flex column resolves against an
 * indeterminate height and collapses, which is what broke the old bars.
 *
 * One series, so no legend box - the panel title names what is plotted. The peak
 * is direct-labelled and everything else surfaces on hover, per the "never a
 * number on every point" rule.
 */

// Validated against the dark chart surface (#1a1a19) with the dataviz six-checks:
// lightness band, chroma floor, CVD separation, normal-vision floor, contrast.
const ACCENT = "#3b82f6";

export interface ColumnPoint {
  key: string;
  label: string;
  value: number;
  /** Secondary figure shown in the tooltip only, e.g. unique users. */
  sub?: string;
}

const W = 760;
const PAD = { top: 26, right: 14, bottom: 40, left: 42 };

/** Clean axis steps - counts are integers, so no fractional ticks. */
function axisTicks(max: number) {
  const target = 4;
  const raw = Math.max(1, max) / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const raw10 = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  // Counts are whole numbers - a 0.5 step would print duplicate ticks.
  const step = Math.max(1, Math.round(raw10));
  const top = Math.ceil(Math.max(1, max) / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  return { top, ticks };
}

/** 4px rounded data-end, square at the baseline. */
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function ColumnChart({
  data,
  height = 260,
  unit = "searches",
  /** Show every nth x label; auto-thinned when omitted. */
  labelEvery,
  className,
}: {
  data: ColumnPoint[];
  height?: number;
  unit?: string;
  labelEvery?: number;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-10 text-center">Nothing to plot yet.</p>
    );
  }

  const H = height;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const max = Math.max(...data.map((d) => d.value));
  const { top, ticks } = axisTicks(max);

  const band = plotW / data.length;
  // Cap the mark and leave the band's remainder as air, min 2px surface gap.
  const barW = Math.max(3, Math.min(24, band - Math.max(2, band * 0.25)));
  const x = (i: number) => PAD.left + band * i + (band - barW) / 2;
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;

  const every = labelEvery ?? Math.ceil(data.length / 12);
  const peakIndex = data.findIndex((d) => d.value === max);
  const active = hover ?? (max > 0 ? peakIndex : null);
  const point = active === null ? null : data[active];

  return (
    <div className={cn("relative", className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`${unit} per ${data.length} buckets, peak ${max}`}
        onMouseLeave={() => setHover(null)}
      >
        {/* Recessive hairline grid, plus the y ticks that carry unlabelled values. */}
        {ticks.map((tick) => (
          <g key={tick} className="text-border">
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="currentColor"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={PAD.left - 8}
              y={y(tick) + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              className="text-muted-foreground tnum"
            >
              {tick}
            </text>
          </g>
        ))}

        {data.map((d, i) => {
          const barH = max === 0 ? 0 : Math.max(d.value > 0 ? 2 : 0, (d.value / top) * plotH);
          const isActive = active === i;
          return (
            <g key={d.key}>
              {/* Hit target spans the whole band, wider than the mark. */}
              <rect
                x={PAD.left + band * i}
                y={PAD.top}
                width={band}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                tabIndex={-1}
              >
                <title>{`${d.label}: ${d.value} ${unit}${d.sub ? ` · ${d.sub}` : ""}`}</title>
              </rect>

              {d.value === 0 ? (
                // Zero still gets a seat: a 2px stub on the baseline.
                <rect
                  x={x(i)}
                  y={PAD.top + plotH - 2}
                  width={barW}
                  height={2}
                  className="text-border"
                  fill="currentColor"
                  pointerEvents="none"
                />
              ) : (
                <path
                  d={barPath(x(i), PAD.top + plotH - barH, barW, barH)}
                  fill={ACCENT}
                  opacity={isActive ? 1 : 0.78}
                  pointerEvents="none"
                />
              )}

              {(i % every === 0 || i === data.length - 1 || isActive) && (
                <text
                  x={PAD.left + band * i + band / 2}
                  y={H - 22}
                  textAnchor="middle"
                  fontSize={11}
                  fill="currentColor"
                  className={isActive ? "text-foreground" : "text-muted-foreground"}
                  pointerEvents="none"
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Baseline sits above the x labels so bars read from a single anchor. */}
        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={PAD.top + plotH}
          y2={PAD.top + plotH}
          stroke="currentColor"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          className="text-border"
        />

        {/* One selective direct label: hovered bucket, else the peak. */}
        {point && point.value > 0 && (
          <text
            x={Math.min(
              W - PAD.right - 14,
              Math.max(PAD.left + 14, PAD.left + band * active! + band / 2)
            )}
            y={Math.max(14, y(point.value) - 9)}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill="currentColor"
            className="text-foreground tnum"
            pointerEvents="none"
          >
            {point.value}
          </text>
        )}
      </svg>

      {/* Hover readout - the label + secondary figure that won't fit on the mark. */}
      <p className="mt-1 text-center text-[11px] text-muted-foreground min-h-[16px]">
        {point ? (
          <>
            <span className="text-foreground font-medium">{point.label}</span> · {point.value}{" "}
            {unit}
            {point.sub ? ` · ${point.sub}` : ""}
            {hover === null && " (peak)"}
          </>
        ) : null}
      </p>
    </div>
  );
}
