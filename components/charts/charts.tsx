'use client';
// Thin wrappers over Recharts following the dataviz rules: one axis, recessive grid,
// 4px rounded bar ends, 2px lines, tooltip on every chart, legend only for 2+ series.
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface Series { key: string; name: string; color?: 'chart-1' | 'chart-2' }
const axis = { stroke: 'hsl(var(--muted-foreground))', fontSize: 11, tickLine: false, axisLine: false } as const;
const tooltipStyle = {
  contentStyle: { background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 10, fontSize: 12, color: 'hsl(var(--foreground))' },
  labelStyle: { color: 'hsl(var(--muted-foreground))', marginBottom: 4 },
  itemStyle: { color: 'hsl(var(--foreground))' },
  cursor: { fill: 'hsl(var(--muted) / 0.5)', stroke: 'hsl(var(--border))' },
};

export function BarSeriesChart({ data, x, series, height = 220, unit, layout = 'horizontal', yMax }: {
  data: Record<string, any>[]; x: string; series: Series[]; height?: number; unit?: string; layout?: 'horizontal' | 'vertical'; yMax?: number;
}) {
  const vertical = layout === 'vertical';
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={vertical ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 8, left: vertical ? 8 : -16, bottom: 0 }} barGap={2}>
        <CartesianGrid stroke="var(--chart-grid)" vertical={vertical} horizontal={!vertical} />
        {vertical ? <><XAxis type="number" {...axis} domain={[0, yMax ?? 'auto']} unit={unit} /><YAxis type="category" dataKey={x} {...axis} width={130} /></>
          : <><XAxis dataKey={x} {...axis} /><YAxis {...axis} unit={unit} domain={[0, yMax ?? 'auto']} allowDecimals={false} /></>}
        <Tooltip {...tooltipStyle} formatter={(v: any, n: any) => [`${v}${unit ?? ''}`, n]} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: 'hsl(var(--muted-foreground))' }} iconType="circle" iconSize={8} />}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={`var(--${s.color ?? (i ? 'chart-2' : 'chart-1')})`}
            radius={vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={vertical ? 16 : 28} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function LineSeriesChart({ data, x, series, height = 220, unit, yMax }: { data: Record<string, any>[]; x: string; series: Series[]; height?: number; unit?: string; yMax?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey={x} {...axis} minTickGap={16} />
        <YAxis {...axis} unit={unit} domain={[0, yMax ?? 'auto']} />
        <Tooltip {...tooltipStyle} formatter={(v: any, n: any) => [v === null ? '—' : `${v}${unit ?? ''}`, n]} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} iconType="plainline" />}
        {series.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={`var(--${s.color ?? (i ? 'chart-2' : 'chart-1')})`} strokeWidth={2}
            dot={{ r: 3, strokeWidth: 0, fill: `var(--${s.color ?? (i ? 'chart-2' : 'chart-1')})` }} activeDot={{ r: 5, stroke: 'hsl(var(--card))', strokeWidth: 2 }} connectNulls />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
