"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CloudSun, MapPin, Navigation, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { RouteWeatherResult } from "@/lib/route-weather";

interface CorridorNode {
  id: string;
  label: string;
  region: "IN" | "EU";
  originName: string;
  hubName: string;
  destName: string;
  originPt: { x: number; y: number };
  hubPt: { x: number; y: number };
  destPt: { x: number; y: number };
  delaySummary: string;
  recommended: string;
  savings: string;
  driveCheck: string;
  consoleHref: string;
}

const CORRIDORS: readonly CorridorNode[] = [
  {
    id: "jnpt-blr",
    label: "JNPT → Bengaluru",
    region: "IN",
    originName: "JNPT (Nhava Sheva)",
    hubName: "Pune Hub",
    destName: "Bengaluru ICD",
    originPt: { x: 112, y: 178 },
    hubPt: { x: 162, y: 196 },
    destPt: { x: 220, y: 248 },
    delaySummary: "4d berth congestion · ₹5,00,000 exposure",
    recommended: "IndiGo CarGo Air (Day 3 · ₹3,15,000)",
    savings: "Saves ₹1,85,000",
    driveCheck: "984 km road (~17.5h physical)",
    consoleHref: "/console?scenario=express",
  },
  {
    id: "mundra-ncr",
    label: "Mundra → Delhi NCR",
    region: "IN",
    originName: "Mundra Port",
    hubName: "Jaipur Corridor",
    destName: "Delhi NCR ICD",
    originPt: { x: 76, y: 118 },
    hubPt: { x: 166, y: 92 },
    destPt: { x: 238, y: 66 },
    delaySummary: "4d yard backlog · ₹1,75,000 capped",
    recommended: "Rivigo Relay Road (Day 6 · ₹1,25,000)",
    savings: "Saves ₹50,000 (1d grace)",
    driveCheck: "1,140 km road (~19.2h physical)",
    consoleHref: "/console?scenario=grace-cap",
  },
  {
    id: "chennai-hyd",
    label: "Chennai → Hyderabad",
    region: "IN",
    originName: "Chennai Port",
    hubName: "Nellore Relay",
    destName: "Hyderabad ICD",
    originPt: { x: 288, y: 246 },
    hubPt: { x: 274, y: 204 },
    destPt: { x: 236, y: 174 },
    delaySummary: "3d slip · Injection note quarantined",
    recommended: "TCI Express Road (Day 6 · ₹92,000)",
    savings: "Saves ₹75,000",
    driveCheck: "628 km road (~11.4h physical)",
    consoleHref: "/console?scenario=injection",
  },
  {
    id: "rtm-muc",
    label: "Rotterdam → Munich",
    region: "EU",
    originName: "Rotterdam Quay",
    hubName: "Frankfurt Hub",
    destName: "Munich Terminal",
    originPt: { x: 96, y: 92 },
    hubPt: { x: 194, y: 146 },
    destPt: { x: 296, y: 208 },
    delaySummary: "4d port slip · $6,000 exposure",
    recommended: "Air Express (Day 4 · $3,800)",
    savings: "Saves $2,200",
    driveCheck: "832 km road (8.7h OSRM verified)",
    consoleHref: "/console?scenario=express",
  },
];

export function CorridorMapCard() {
  const [selectedId, setSelectedId] = React.useState<string>("jnpt-blr");
  const [weather, setWeather] = React.useState<RouteWeatherResult | null>(null);

  React.useEffect(() => {
    const controller = new AbortController();
    fetch("/api/weather", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: RouteWeatherResult | null) => {
        if (!controller.signal.aborted && payload) {
          setWeather(payload);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const active =
    CORRIDORS.find((c) => c.id === selectedId) ?? CORRIDORS[0];

  const isIndia = active.region === "IN";
  const sameRegionCorridors = CORRIDORS.filter((c) => c.region === active.region);

  const stalledPath = `M ${active.originPt.x} ${active.originPt.y} Q ${(active.originPt.x + active.hubPt.x) / 2 - 14} ${(active.originPt.y + active.hubPt.y) / 2 + 18}, ${active.hubPt.x} ${active.hubPt.y} T ${active.destPt.x} ${active.destPt.y}`;
  const recoveryPath = `M ${active.originPt.x} ${active.originPt.y} Q ${(active.originPt.x + active.destPt.x) / 2} ${Math.min(active.originPt.y, active.destPt.y) - 42}, ${active.destPt.x} ${active.destPt.y}`;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-black/[0.06] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="clay-well inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#E4F4F7] text-[#185A66]">
              <Navigation className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle className="text-base font-semibold text-[#111111]">
                Interactive corridor &amp; reroute map
              </CardTitle>
              <CardDescription className="text-xs text-[#555555]">
                Select any freight lane to inspect delayed vs. recovered paths,
                drive-time checks, and corridor weather
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CORRIDORS.map((corridor) => {
              const isSelected = corridor.id === active.id;
              return (
                <button
                  key={corridor.id}
                  type="button"
                  onClick={() => setSelectedId(corridor.id)}
                  className={`px-3 py-1.5 text-xs font-medium transition-all ${
                    isSelected
                      ? "clay-pill-dark"
                      : "clay-pill-light hover:-translate-y-0.5"
                  }`}
                >
                  {corridor.label}
                </button>
              );
            })}
          </div>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-1 gap-6 pt-5 lg:grid-cols-12">
        {/* Stylized Interactive SVG Map Canvas */}
        <div className="clay-inset relative overflow-hidden rounded-[20px] border border-black/[0.06] bg-[#F7F5F2] p-4 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-medium text-[#111111]">
              {isIndia ? "INDIA FREIGHT CORRIDORS" : "EU CORRIDOR (EVAL)"}
            </span>
            <div className="flex items-center gap-3 font-mono text-xs text-[#555555]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-4 rounded-full bg-[#E5484D]" />
                Delayed lane
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-4 rounded-full bg-[#3AA6B9]" />
                Recovery arc
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 380 285"
            className="h-64 w-full select-none"
            role="img"
            aria-label={`Route map for ${active.originName} to ${active.destName}`}
          >
            {/* Subtle coordinate grid */}
            <g stroke="rgba(17,17,17,0.05)" strokeWidth="1">
              <line x1="0" y1="70" x2="380" y2="70" />
              <line x1="0" y1="140" x2="380" y2="140" />
              <line x1="0" y1="210" x2="380" y2="210" />
              <line x1="95" y1="0" x2="95" y2="285" />
              <line x1="190" y1="0" x2="190" y2="285" />
              <line x1="285" y1="0" x2="285" y2="285" />
            </g>

            {/* Stylized peninsula / landmass silhouette */}
            {isIndia ? (
              <path
                d="M 140 16 L 265 24 L 330 85 L 304 168 L 288 250 L 222 276 L 154 248 L 106 184 L 68 122 L 102 68 Z"
                fill="#FFFFFF"
                stroke="rgba(17,17,17,0.12)"
                strokeWidth="1.5"
              />
            ) : (
              <path
                d="M 48 56 L 298 44 L 346 138 L 318 242 L 146 254 L 64 178 Z"
                fill="#FFFFFF"
                stroke="rgba(17,17,17,0.12)"
                strokeWidth="1.5"
              />
            )}

            {/* Other inactive corridors in region */}
            {sameRegionCorridors
              .filter((c) => c.id !== active.id)
              .map((c) => (
                <line
                  key={c.id}
                  x1={c.originPt.x}
                  y1={c.originPt.y}
                  x2={c.destPt.x}
                  y2={c.destPt.y}
                  stroke="rgba(17,17,17,0.14)"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
              ))}

            {/* Delayed baseline lane (red dashed) */}
            <path
              d={stalledPath}
              fill="none"
              stroke="#E5484D"
              strokeWidth="2.5"
              strokeDasharray="6 5"
              strokeLinecap="round"
            />

            {/* Recommended recovery arc (teal solid) */}
            <path
              d={recoveryPath}
              fill="none"
              stroke="#3AA6B9"
              strokeWidth="3.5"
              strokeLinecap="round"
            />

            {/* Origin Pin */}
            <g>
              <circle
                cx={active.originPt.x}
                cy={active.originPt.y}
                r="7"
                fill="#E5484D"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <text
                x={active.originPt.x}
                y={active.originPt.y - 13}
                textAnchor="middle"
                fill="#111111"
                fontSize="10"
                fontWeight="600"
              >
                {active.originName}
              </text>
            </g>

            {/* Midpoint Hub Pin */}
            <g>
              <circle
                cx={active.hubPt.x}
                cy={active.hubPt.y}
                r="5.5"
                fill="#E5A93C"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <text
                x={active.hubPt.x}
                y={active.hubPt.y + 16}
                textAnchor="middle"
                fill="#555555"
                fontSize="9.5"
              >
                {active.hubName}
              </text>
            </g>

            {/* Destination Pin */}
            <g>
              <circle
                cx={active.destPt.x}
                cy={active.destPt.y}
                r="7.5"
                fill="#185A66"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <text
                x={active.destPt.x}
                y={active.destPt.y - 13}
                textAnchor="middle"
                fill="#111111"
                fontSize="10"
                fontWeight="600"
              >
                {active.destName}
              </text>
            </g>
          </svg>
        </div>

        {/* Right Side: Actionable Corridor Breakdown */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Badge
                variant="outline"
                className="rounded-full border-[#3AA6B9]/35 bg-[#E4F4F7] font-mono text-xs font-medium text-[#185A66]"
              >
                {active.savings}
              </Badge>
              <span className="font-mono text-xs text-[#555555]">
                {active.driveCheck}
              </span>
            </div>

            <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#9F1D22]">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Disruption &amp; SLA exposure</span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#111111]">
                {active.delaySummary}
              </p>
            </div>

            <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#185A66]">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Recommended recovery option</span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#111111]">
                {active.recommended}
              </p>
            </div>

            {weather && (
              <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#111111]">
                  <span className="inline-flex items-center gap-1.5">
                    <CloudSun className="h-3.5 w-3.5 text-[#185A66]" aria-hidden="true" />
                    <span>Live weather signal</span>
                  </span>
                  <span className="font-mono text-xs font-normal text-[#555555]">
                    {weather.source}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#555555]">
                  {weather.waypoints
                    .map((w) => `${w.waypoint}: ${w.condition}`)
                    .join(" · ")}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Link
              href="/cases"
              className="clay-pill-light inline-flex h-9 items-center px-4 text-xs font-medium transition-transform hover:-translate-y-0.5"
            >
              View all cases
            </Link>
            <Link
              href={active.consoleHref}
              className="clay-pill-dark inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium transition-all"
            >
              Simulate this lane
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
