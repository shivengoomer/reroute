"use client";

import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Cell,
  ResponsiveContainer,
} from "recharts";

export interface LatencyChartRow {
  scenarioId: string;
  title: string;
  latencyMs: number;
}

interface LatencyChartProps {
  rows: LatencyChartRow[];
  avgLatency: number;
  maxLatency: number;
}

function formatMs(value: number) {
  return `${value} ms`;
}

export function LatencyChart({ rows, avgLatency, maxLatency }: LatencyChartProps) {
  const innerMax = Math.ceil((maxLatency * 1.15) / 50) * 50;

  return (
    <div className="mt-3 h-[230px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          margin={{ top: 24, right: 12, bottom: 0, left: 0 }}
          barCategoryGap="32%"
        >
        <defs>
          <linearGradient id="latencyBar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2b2b2b" />
            <stop offset="100%" stopColor="#151515" />
          </linearGradient>
          <linearGradient id="latencyBarTeal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#25d5e2" />
            <stop offset="100%" stopColor="#00bbcb" />
          </linearGradient>
        </defs>

        <CartesianGrid
          vertical={false}
          strokeDasharray="3 5"
          stroke="#ececec"
          strokeWidth={1}
        />
        <XAxis
          dataKey="scenarioId"
          tick={{ fontSize: 11, fill: "#646567" }}
          axisLine={{ stroke: "#ececec" }}
          tickLine={false}
          tickMargin={8}
        />
        <YAxis
          tick={{ fontSize: 10, fill: "#9a9a9a", fontFamily: "ui-monospace, monospace" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => `${v}ms`}
          width={48}
          domain={[0, innerMax]}
          tickCount={5}
        />
        <Tooltip
          cursor={{ fill: "rgba(0, 187, 203, 0.06)" }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const row = payload[0]?.payload as LatencyChartRow | undefined;
            if (!row) return null;
            return (
              <div className="rounded-xl border border-[#e5e5e5] bg-white px-3.5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.10)]">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#9a9a9a]">
                  {row.scenarioId}
                </p>
                <p className="mt-0.5 text-[13px] font-semibold text-[#151515]">{row.title}</p>
                <p className="mt-1 font-mono text-[12px] font-medium text-[#006772]">
                  {formatMs(row.latencyMs)}
                </p>
              </div>
            );
          }}
        />
        <ReferenceLine
          y={avgLatency}
          stroke="#00bbcb"
          strokeDasharray="4 4"
          strokeOpacity={0.7}
          label={{
            value: `avg ${avgLatency}ms`,
            position: "insideTopRight",
            fontSize: 10,
            fill: "#0a8a96",
            fontWeight: 700,
            fontFamily: "ui-monospace, monospace",
          }}
        />
        <Bar
          dataKey="latencyMs"
          radius={[7, 7, 0, 0]}
          barSize={40}
          isAnimationActive
          animationDuration={700}
          animationEasing="ease-out"
        >
          {rows.map((row) => (
            <Cell
              key={row.scenarioId}
              fill={row.scenarioId === "failure" ? "url(#latencyBarTeal)" : "url(#latencyBar)"}
            />
          ))}
        </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
