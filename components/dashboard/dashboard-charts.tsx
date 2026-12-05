"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// All colors come from the theme tokens in app/globals.css, so charts follow light and dark mode.
const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };
const GRID = "var(--border)";
const TOOLTIP = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    color: "var(--popover-foreground)",
    fontSize: 12,
  },
  labelStyle: { color: "var(--popover-foreground)", fontWeight: 600 },
  itemStyle: { color: "var(--popover-foreground)" },
  cursor: { fill: "var(--muted)", opacity: 0.5 },
};

function Empty({ text }: { text: string }) {
  return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">{text}</div>;
}

function Legend({ items }: { items: Array<{ label: string; color: string; value?: number }> }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: item.color }} />
          <span>{item.label[0].toUpperCase() + item.label.slice(1)}</span>
          {item.value !== undefined ? <span className="font-medium text-foreground tabular-nums">{item.value}</span> : null}
        </span>
      ))}
    </div>
  );
}

export type ActivityPoint = { date: string; leads: number; emails: number; replies: number };

const ACTIVITY_SERIES = [
  { key: "leads", label: "Leads found", color: "var(--chart-1)" },
  { key: "emails", label: "Emails sent", color: "var(--chart-2)" },
  { key: "replies", label: "Replies", color: "var(--chart-3)" },
] as const;

export function ActivityChart({ data }: { data: ActivityPoint[] }) {
  const totals = ACTIVITY_SERIES.map((s) => ({ ...s, value: data.reduce((sum, d) => sum + d[s.key], 0) }));
  return (
    <div className="space-y-3">
      <Legend items={totals} />
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
            <defs>
              {ACTIVITY_SERIES.map((s) => (
                <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={s.color} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
            <XAxis dataKey="date" tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
            <Tooltip {...TOOLTIP} cursor={{ stroke: "var(--border)" }} />
            {ACTIVITY_SERIES.map((s) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                fill={`url(#fill-${s.key})`}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export type FunnelStep = { label: string; value: number; rate: string };

export function FunnelChart({ data }: { data: FunnelStep[] }) {
  if (!data[0]?.value) return <div className="h-64"><Empty text="No leads yet." /></div>;
  const rows = data.map((step) => ({ ...step, display: step.rate ? `${step.value} · ${step.rate}` : String(step.value) }));
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 72, left: 8, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" tick={AXIS} tickLine={false} axisLine={false} width={80} />
          <Tooltip {...TOOLTIP} formatter={(value) => [value, "Leads"]} />
          <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={22} minPointSize={3}>
            {data.map((step, i) => (
              <Cell key={step.label} fill={`var(--chart-${(i % 5) + 1})`} />
            ))}
            <LabelList dataKey="display" position="right" style={{ fontSize: 12, fill: "var(--foreground)" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type CountPoint = { label: string; count: number };

const STATUS_COLOR: Record<string, string> = {
  new: "var(--chart-1)",
  contacted: "var(--info)",
  qualified: "var(--chart-2)",
  proposal: "var(--chart-5)",
  negotiation: "var(--warning)",
  won: "var(--success)",
  lost: "var(--destructive)",
};

export function PipelineChart({ data }: { data: CountPoint[] }) {
  if (!data.some((d) => d.count)) return <div className="h-64"><Empty text="No leads yet." /></div>;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, left: 8, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke={GRID} strokeDasharray="3 3" />
          <XAxis type="number" allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={88}
            interval={0}
            tickFormatter={(v: string) => v[0].toUpperCase() + v.slice(1)}
          />
          <Tooltip {...TOOLTIP} formatter={(value) => [value, "Leads"]} />
          <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18} minPointSize={3}>
            {data.map((d) => (
              <Cell key={d.label} fill={STATUS_COLOR[d.label] || "var(--muted-foreground)"} />
            ))}
            <LabelList dataKey="count" position="right" style={{ fontSize: 12, fill: "var(--foreground)" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const SENTIMENT_COLOR: Record<string, string> = {
  positive: "var(--success)",
  neutral: "var(--info)",
  negative: "var(--destructive)",
  unknown: "var(--muted-foreground)",
};

export function SentimentDonut({ data }: { data: CountPoint[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  if (!total) return <div className="h-56"><Empty text="No leads yet." /></div>;
  const items = data.map((d) => ({ label: d.label, value: d.count, color: SENTIMENT_COLOR[d.label] || "var(--muted-foreground)" }));
  return (
    <div className="space-y-3">
      <div className="relative h-48">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip {...TOOLTIP} />
            <Pie data={data} dataKey="count" nameKey="label" innerRadius="62%" outerRadius="90%" paddingAngle={data.length > 1 ? 2 : 0} strokeWidth={0}>
              {items.map((item) => (
                <Cell key={item.label} fill={item.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums">{total}</span>
          <span className="text-xs text-muted-foreground">leads</span>
        </div>
      </div>
      <Legend items={items} />
    </div>
  );
}

export function ScoreChart({ data }: { data: CountPoint[] }) {
  if (!data.some((d) => d.count)) return <div className="h-56"><Empty text="No scored leads yet." /></div>;
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval={0} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip {...TOOLTIP} labelFormatter={(label) => `Fit ${label}/10`} formatter={(value) => [value, "Leads"]} />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={28}>
            {data.map((d) => {
              const score = Number(d.label);
              const color = score >= 8 ? "var(--success)" : score >= 5 ? "var(--warning)" : "var(--destructive)";
              return <Cell key={d.label} fill={color} />;
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
