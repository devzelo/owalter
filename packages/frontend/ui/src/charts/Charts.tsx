"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CATEGORICAL, GRID, AXIS_TEXT } from "./palette";
import { cn } from "../lib/utils";

/* ------------------------------------------------------------------ *
 * Shared plumbing
 * ------------------------------------------------------------------ */

/**
 * Renders at real pixel width so stroke weights never distort.
 *
 * Starts at 0 — never a guessed fallback. An SVG wider than its container
 * would raise the min-content width of every ancestor (grid and flex items
 * are `min-width:auto` by default), which blows the page out horizontally on
 * narrow screens. At 0 there is no such pressure, the container resolves to
 * its true width, and the observer's first callback fills it in before the
 * browser paints.
 *
 * No synchronous clientWidth read on mount: ResizeObserver delivers its first
 * entry after layout but before paint, so there's still no flash — and a page
 * with eight charts no longer forces eight full-document reflows mid-hydration.
 */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setW(el.clientWidth);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Reserves the chart's height until the container width is known. */
function ChartSkeleton({ height }: { height: number }) {
  return (
    <div
      style={{ height }}
      aria-hidden
      className="w-full animate-pulse rounded-xl bg-ink-50"
    />
  );
}

function niceTicks(max: number, count = 4) {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw)! * mag;
  const top = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) out.push(Number(v.toFixed(6)));
  return out;
}

function smoothPath(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const mx = (p0.x + p1.x) / 2;
    d += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export type Series = { name: string; values: number[]; color?: string };

/* ------------------------------------------------------------------ *
 * Legend — always present for >= 2 series
 * ------------------------------------------------------------------ */

export function Legend({
  series,
  className,
}: {
  series: { name: string; color: string }[];
  className?: string;
}) {
  if (series.length < 2) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5", className)}>
      {series.map((s) => (
        <span key={s.name} className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-[2px]"
            style={{ backgroundColor: s.color }}
          />
          <span className="text-[0.6875rem] font-semibold text-ink-500">{s.name}</span>
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Tooltip shell
 * ------------------------------------------------------------------ */

function Tooltip({
  x,
  y,
  width,
  children,
}: {
  x: number;
  y: number;
  width: number;
  children: ReactNode;
}) {
  const flip = x > width - 120;
  return (
    <div
      className="pointer-events-none absolute z-20 min-w-[8.5rem] rounded-xl border border-ink-100 bg-white p-2.5 shadow-[var(--shadow-lift)]"
      style={{
        left: flip ? undefined : x + 12,
        right: flip ? width - x + 12 : undefined,
        top: Math.max(4, y - 12),
      }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Area / line chart — crosshair + tooltip by default
 * ------------------------------------------------------------------ */

export function AreaChart({
  labels,
  series,
  height = 240,
  valueFormat = (v: number) => String(v),
  fill = true,
  className,
}: {
  labels: string[];
  series: Series[];
  height?: number;
  valueFormat?: (v: number) => string;
  fill?: boolean;
  className?: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const pad = { top: 14, right: 12, bottom: 26, left: 40 };
  const plotW = Math.max(10, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;

  const colored = series.map((s, i) => ({
    ...s,
    color: s.color ?? CATEGORICAL[i % CATEGORICAL.length],
  }));

  const max = Math.max(1, ...colored.flatMap((s) => s.values));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];

  const xAt = (i: number) =>
    pad.left + (labels.length === 1 ? plotW / 2 : (i / (labels.length - 1)) * plotW);
  const yAt = (v: number) => pad.top + plotH - (v / top) * plotH;

  const labelEvery = Math.ceil(labels.length / Math.max(2, Math.floor(plotW / 62)));

  return (
    <div ref={ref} className={cn("relative w-full min-w-0", className)}>
      <Legend series={colored} className="mb-3" />
      {width === 0 ? (
        <ChartSkeleton height={height} />
      ) : (
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Line chart: ${colored.map((s) => s.name).join(", ")}`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const rel = e.clientX - rect.left - pad.left;
          const idx = Math.round((rel / plotW) * (labels.length - 1));
          setHover(Math.min(labels.length - 1, Math.max(0, idx)));
        }}
      >
        {/* Recessive grid */}
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={yAt(t)}
              y2={yAt(t)}
              stroke={GRID}
              strokeWidth={1}
            />
            <text
              x={pad.left - 8}
              y={yAt(t) + 3.5}
              textAnchor="end"
              fontSize={11}
              fill={AXIS_TEXT}
              fontWeight={600}
            >
              {valueFormat(t)}
            </text>
          </g>
        ))}

        {/* X labels */}
        {labels.map((l, i) =>
          i % labelEvery === 0 || i === labels.length - 1 ? (
            <text
              key={l + i}
              x={xAt(i)}
              y={height - 7}
              textAnchor="middle"
              fontSize={11}
              fill={AXIS_TEXT}
              fontWeight={600}
            >
              {l}
            </text>
          ) : null,
        )}

        {colored.map((s, si) => {
          const pts = s.values.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
          const line = smoothPath(pts);
          return (
            <g key={s.name}>
              {fill && (
                <>
                  <defs>
                    <linearGradient id={`grad-${si}-${s.name.replace(/\W/g, "")}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={s.color} stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <path
                    d={`${line} L ${pts[pts.length - 1].x} ${pad.top + plotH} L ${pts[0].x} ${pad.top + plotH} Z`}
                    fill={`url(#grad-${si}-${s.name.replace(/\W/g, "")})`}
                  />
                </>
              )}
              <path d={line} fill="none" stroke={s.color} strokeWidth={2} strokeLinecap="round" />
            </g>
          );
        })}

        {/* Crosshair */}
        {hover !== null && (
          <>
            <line
              x1={xAt(hover)}
              x2={xAt(hover)}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke={AXIS_TEXT}
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            {colored.map((s) => (
              <circle
                key={s.name}
                cx={xAt(hover)}
                cy={yAt(s.values[hover] ?? 0)}
                r={4.5}
                fill={s.color}
                stroke="#fff"
                strokeWidth={2}
              />
            ))}
          </>
        )}
      </svg>
      )}

      {hover !== null && (
        <Tooltip x={xAt(hover)} y={pad.top} width={width}>
          <p className="mb-1.5 text-[0.6875rem] font-bold text-ink-400">{labels[hover]}</p>
          {colored.map((s) => (
            <div key={s.name} className="flex items-center gap-2 py-0.5">
              <span
                className="h-2 w-2 shrink-0 rounded-[2px]"
                style={{ backgroundColor: s.color }}
              />
              <span className="flex-1 text-xs text-ink-500">{s.name}</span>
              <span className="text-xs font-bold text-ink-900">
                {valueFormat(s.values[hover] ?? 0)}
              </span>
            </div>
          ))}
        </Tooltip>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Bar chart — 4px rounded data-ends anchored to the baseline,
 * 2px surface gap between adjacent bars.
 * ------------------------------------------------------------------ */

export function BarChart({
  labels,
  series,
  height = 240,
  valueFormat = (v: number) => String(v),
  className,
}: {
  labels: string[];
  series: Series[];
  height?: number;
  valueFormat?: (v: number) => string;
  className?: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const pad = { top: 14, right: 8, bottom: 26, left: 40 };
  const plotW = Math.max(10, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;

  const colored = series.map((s, i) => ({
    ...s,
    color: s.color ?? CATEGORICAL[i % CATEGORICAL.length],
  }));

  const max = Math.max(1, ...colored.flatMap((s) => s.values));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];

  const slot = plotW / labels.length;
  const groupW = Math.min(slot * 0.68, 56);
  const barW = Math.max(4, (groupW - 2 * (colored.length - 1)) / colored.length);
  const yAt = (v: number) => pad.top + plotH - (v / top) * plotH;

  return (
    <div ref={ref} className={cn("relative w-full min-w-0", className)}>
      <Legend series={colored} className="mb-3" />
      {width === 0 ? (
        <ChartSkeleton height={height} />
      ) : (
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Bar chart: ${colored.map((s) => s.name).join(", ")}`}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={yAt(t)}
              y2={yAt(t)}
              stroke={GRID}
              strokeWidth={1}
            />
            <text
              x={pad.left - 8}
              y={yAt(t) + 3.5}
              textAnchor="end"
              fontSize={11}
              fill={AXIS_TEXT}
              fontWeight={600}
            >
              {valueFormat(t)}
            </text>
          </g>
        ))}

        {labels.map((l, i) => {
          const cx = pad.left + slot * i + slot / 2;
          return (
            <g
              key={l + i}
              onMouseEnter={() => setHover(i)}
              style={{ cursor: "default" }}
            >
              {/* Generous hit target, larger than the marks */}
              <rect
                x={pad.left + slot * i}
                y={pad.top}
                width={slot}
                height={plotH}
                fill={hover === i ? "rgba(20,23,27,0.03)" : "transparent"}
              />
              {colored.map((s, si) => {
                const v = s.values[i] ?? 0;
                const h = Math.max(v > 0 ? 3 : 0, plotH - (yAt(v) - pad.top));
                const x = cx - groupW / 2 + si * (barW + 2);
                return (
                  <rect
                    key={s.name}
                    x={x}
                    y={pad.top + plotH - h}
                    width={barW}
                    height={h}
                    rx={4}
                    fill={s.color}
                    opacity={hover === null || hover === i ? 1 : 0.42}
                    className="transition-opacity duration-150"
                  />
                );
              })}
              <text
                x={cx}
                y={height - 7}
                textAnchor="middle"
                fontSize={11}
                fill={AXIS_TEXT}
                fontWeight={600}
              >
                {l}
              </text>
            </g>
          );
        })}
      </svg>
      )}

      {hover !== null && (
        <Tooltip x={pad.left + slot * hover + slot / 2} y={pad.top} width={width}>
          <p className="mb-1.5 text-[0.6875rem] font-bold text-ink-400">{labels[hover]}</p>
          {colored.map((s) => (
            <div key={s.name} className="flex items-center gap-2 py-0.5">
              <span
                className="h-2 w-2 shrink-0 rounded-[2px]"
                style={{ backgroundColor: s.color }}
              />
              <span className="flex-1 text-xs text-ink-500">{s.name}</span>
              <span className="text-xs font-bold text-ink-900">
                {valueFormat(s.values[hover] ?? 0)}
              </span>
            </div>
          ))}
        </Tooltip>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Donut — direct-labeled, 2px surface gap between segments
 * ------------------------------------------------------------------ */

export function DonutChart({
  data,
  size = 176,
  thickness = 22,
  centerLabel,
  centerValue,
  className,
}: {
  data: { name: string; value: number; color?: string }[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((a, b) => a + b.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const gap = 2; // surface gap in px along the arc

  let offset = 0;
  const arcs = data.map((d, i) => {
    const len = (d.value / total) * c;
    const arc = {
      ...d,
      color: d.color ?? CATEGORICAL[i % CATEGORICAL.length],
      len: Math.max(0, len - gap),
      offset,
      pct: (d.value / total) * 100,
    };
    offset += len;
    return arc;
  });

  return (
    <div className={cn("flex flex-wrap items-center gap-6", className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={GRID} strokeWidth={thickness} />
          {arcs.map((a, i) => (
            <circle
              key={a.name}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={a.color}
              strokeWidth={hover === i ? thickness + 4 : thickness}
              strokeDasharray={`${a.len} ${c - a.len}`}
              strokeDashoffset={-a.offset}
              strokeLinecap="butt"
              className="cursor-default transition-all duration-200"
              opacity={hover === null || hover === i ? 1 : 0.45}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-extrabold text-ink-900">
            {hover !== null ? `${Math.round(arcs[hover].pct)}%` : centerValue}
          </span>
          <span className="mt-0.5 max-w-[6.5rem] text-center text-[0.6875rem] leading-tight font-semibold text-ink-400">
            {hover !== null ? arcs[hover].name : centerLabel}
          </span>
        </div>
      </div>

      {/* Direct labels double as the legend */}
      <ul className="min-w-[9rem] flex-1 space-y-2.5">
        {arcs.map((a, i) => (
          <li
            key={a.name}
            className="flex items-center gap-2.5"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: a.color }}
            />
            <span className="flex-1 truncate text-[0.8125rem] font-medium text-ink-600">
              {a.name}
            </span>
            <span className="text-[0.8125rem] font-bold text-ink-900">{a.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Sparkline — decorative trend inside stat tiles (no hover layer;
 * the tile states the number directly).
 * ------------------------------------------------------------------ */

export function Sparkline({
  values,
  color = CATEGORICAL[0],
  width = 96,
  height = 32,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  const path = useMemo(() => {
    const max = Math.max(...values);
    const min = Math.min(...values);
    const span = max - min || 1;
    const pts = values.map((v, i) => ({
      x: (i / (values.length - 1)) * width,
      y: height - 3 - ((v - min) / span) * (height - 6),
    }));
    return smoothPath(pts);
  }, [values, width, height]);

  return (
    <svg width={width} height={height} aria-hidden className="overflow-visible">
      <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ *
 * Progress ring — a single-value meter, not a chart
 * ------------------------------------------------------------------ */

export function ProgressRing({
  value,
  size = 96,
  thickness = 9,
  color = CATEGORICAL[1],
  label,
}: {
  value: number;
  size?: number;
  thickness?: number;
  color?: string;
  label?: string;
}) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(value), 60);
    return () => clearTimeout(t);
  }, [value]);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={GRID} strokeWidth={thickness} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (shown / 100) * c}
          style={{ transition: "stroke-dashoffset 1s var(--ease-out-soft)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-lg font-extrabold text-ink-900">{value}%</span>
        {label && <span className="text-[0.6875rem] font-semibold text-ink-400">{label}</span>}
      </div>
    </div>
  );
}
