'use client';

import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HourlyForecastPoint } from '@/lib/schema';
import { formatCityTime } from '@/lib/skyTime';

interface HourlyForecastChartProps {
  hourly: HourlyForecastPoint[];
  selectedOffset: number;
  utcOffsetSeconds?: number;
}

interface ChartPoint {
  idx: number;
  label: string;
  pm25: number;
  usAqi: number;
  wind: number;
  pbl: number;
}

function GlassChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
}) {
  if (!active || !payload || !payload[0]) return null;
  const pt = payload[0].payload;
  return (
    <div className="liquid-glass-elevated rounded-2xl px-3.5 py-2.5 text-xs shadow-xl">
      <p className="font-semibold text-[var(--text-primary)]">{pt.label}</p>
      <p className="mt-1 text-[var(--aqi-accent)]">
        PM2.5: <strong>{pt.pm25} µg/m³</strong> (AQI {pt.usAqi})
      </p>
      <p className="text-[var(--text-secondary)]">
        Wind: {pt.wind} km/h • Air lid height: {pt.pbl} m
      </p>
    </div>
  );
}

export function HourlyForecastChart({
  hourly,
  selectedOffset,
  utcOffsetSeconds = 0,
}: HourlyForecastChartProps) {
  const data: ChartPoint[] = useMemo(
    () =>
      hourly.slice(0, 48).map((pt, idx) => ({
        idx,
        label: formatCityTime(pt.time, utcOffsetSeconds, {
          weekday: 'short',
          hour: 'numeric',
        }),
        pm25: pt.pm25,
        usAqi: pt.usAqi,
        wind: pt.windSpeed,
        pbl: pt.boundaryLayerHeight,
      })),
    [hourly, utcOffsetSeconds],
  );

  const summaryText = useMemo(() => {
    if (data.length === 0) return 'No forecast data available.';
    const min = [...data].sort((a, b) => a.pm25 - b.pm25)[0];
    const max = [...data].sort((a, b) => b.pm25 - a.pm25)[0];
    return `48-hour PM2.5 forecast ranges from a low of ${min.pm25} micrograms per cubic meter around ${min.label} to a peak of ${max.pm25} around ${max.label}.`;
  }, [data]);

  const activeLabel = data[selectedOffset]?.label;
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = React.useState(0);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const nextWidth = Math.round(entries[0]?.contentRect.width ?? 0);
      if (nextWidth > 0) setChartWidth(nextWidth);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="w-full">
      <p className="sr-only">{summaryText}</p>
      <div
        ref={containerRef}
        data-chart-width={chartWidth || undefined}
        className="h-56 w-full sm:h-64"
        role="img"
        aria-label={summaryText}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="pm25GlassGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--aqi-accent)" stopOpacity={0.55} />
                <stop offset="95%" stopColor="var(--aqi-accent)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
              interval={7}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<GlassChartTooltip />} />
            {activeLabel && (
              <ReferenceLine
                x={activeLabel}
                stroke="var(--aqi-accent)"
                strokeWidth={2}
                strokeDasharray="4 4"
              />
            )}
            <Area
              type="monotone"
              dataKey="pm25"
              stroke="var(--aqi-accent)"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#pm25GlassGrad)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
