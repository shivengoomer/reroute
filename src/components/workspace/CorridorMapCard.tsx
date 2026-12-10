"use client";

import * as React from "react";
import Link from "next/link";
import Map, { Layer, Marker, Source } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { ArrowRight, CloudSun, MapPin, Navigation, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceBadge } from "@/components/ui/source-badge";
import type { CorridorGeometryResult } from "@/lib/route-plausibility";
import type { CorridorKey, RouteWeatherResult } from "@/lib/route-weather";

interface CorridorPreset {
  id: CorridorKey;
  label: string;
  originName: string;
  destName: string;
  center: { longitude: number; latitude: number; zoom: number };
  delaySummary: string;
  recommended: string;
  savings: string;
  consoleHref: string;
}

const CORRIDORS: readonly CorridorPreset[] = [
  {
    id: "jnpt-blr",
    label: "JNPT → Bengaluru",
    originName: "JNPT (Nhava Sheva)",
    destName: "Bengaluru ICD",
    center: { longitude: 75.3, latitude: 15.9, zoom: 5.1 },
    delaySummary: "4d berth congestion · ₹5,00,000 exposure",
    recommended: "IndiGo CarGo Air (Day 3 · ₹3,15,000)",
    savings: "Saves ₹1,85,000",
    consoleHref: "/console?scenario=express",
  },
  {
    id: "mundra-ncr",
    label: "Mundra → Delhi NCR",
    originName: "Mundra Port",
    destName: "Delhi NCR ICD",
    center: { longitude: 73.5, latitude: 25.8, zoom: 4.8 },
    delaySummary: "4d yard backlog · ₹1,75,000 capped",
    recommended: "Rivigo Relay Road (Day 6 · ₹1,25,000)",
    savings: "Saves ₹50,000 (1d grace)",
    consoleHref: "/console?scenario=grace-cap",
  },
  {
    id: "chennai-hyd",
    label: "Chennai → Hyderabad",
    originName: "Chennai Port",
    destName: "Hyderabad ICD",
    center: { longitude: 79.4, latitude: 15.2, zoom: 5.3 },
    delaySummary: "3d slip · Injection note quarantined",
    recommended: "TCI Express Road (Day 6 · ₹92,000)",
    savings: "Saves ₹75,000",
    consoleHref: "/console?scenario=injection",
  },
  {
    id: "rtm-muc",
    label: "Rotterdam → Munich",
    originName: "Rotterdam Quay",
    destName: "Munich Terminal",
    center: { longitude: 8.1, latitude: 50.0, zoom: 5.0 },
    delaySummary: "4d port slip · $6,000 exposure",
    recommended: "Air Express (Day 4 · $3,800)",
    savings: "Saves $2,200",
    consoleHref: "/console?scenario=express",
  },
];

const FREE_OSM_STYLE = "https://tiles.openfreemap.org/styles/positron";

export function CorridorMapCard() {
  const [selectedId, setSelectedId] = React.useState<CorridorKey>("jnpt-blr");
  const [geometry, setGeometry] = React.useState<CorridorGeometryResult | null>(
    null,
  );
  const [weather, setWeather] = React.useState<RouteWeatherResult | null>(null);

  const active =
    CORRIDORS.find((c) => c.id === selectedId) ?? CORRIDORS[0];

  React.useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch(`/api/corridors?id=${encodeURIComponent(selectedId)}`, {
        signal: controller.signal,
      }).then((r) => (r.ok ? (r.json() as Promise<CorridorGeometryResult>) : null)),
      fetch(`/api/weather?corridor=${encodeURIComponent(selectedId)}`, {
        signal: controller.signal,
      }).then((r) => (r.ok ? (r.json() as Promise<RouteWeatherResult>) : null)),
    ])
      .then(([geomData, weatherData]) => {
        if (controller.signal.aborted) return;
        if (geomData) setGeometry(geomData);
        if (weatherData) setWeather(weatherData);
      })
      .catch(() => {});

    return () => controller.abort();
  }, [selectedId]);

  const routeGeoJson = React.useMemo(() => {
    if (!geometry || geometry.coordinates.length < 2) return null;
    return {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates: geometry.coordinates,
      },
    };
  }, [geometry]);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-black/[0.06] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="clay-well inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#E4F4F7] text-[#185A66]">
              <Navigation className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base font-semibold text-[#111111]">
                  Interactive corridor &amp; reroute map
                </CardTitle>
                {geometry && (
                  <SourceBadge
                    kind={geometry.sourceKind}
                    cachedMinutesAgo={geometry.cachedMinutesAgo}
                  />
                )}
              </div>
              <CardDescription className="text-xs text-[#555555]">
                Real OSRM road geometry on free OpenStreetMap tiles + live
                Open-Meteo waypoint weather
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
        {/* MapLibre GL Canvas */}
        <div className="relative h-72 overflow-hidden rounded-[20px] border border-black/[0.08] bg-[#F7F5F2] lg:col-span-7">
          {!geometry ? (
            <Skeleton className="h-full w-full" />
          ) : (
            <Map
              key={active.id}
              initialViewState={active.center}
              mapStyle={FREE_OSM_STYLE}
              style={{ width: "100%", height: "100%" }}
              attributionControl={false}
            >
              {routeGeoJson && (
                <Source id="osrm-route" type="geojson" data={routeGeoJson}>
                  <Layer
                    id="osrm-route-line"
                    type="line"
                    paint={{
                      "line-color": "#3AA6B9",
                      "line-width": 4,
                      "line-opacity": 0.9,
                    }}
                  />
                </Source>
              )}

              {weather?.waypoints.map((wp, idx) => {
                if (
                  typeof wp.longitude !== "number" ||
                  typeof wp.latitude !== "number"
                ) {
                  return null;
                }
                const bg =
                  wp.severity === "severe"
                    ? "bg-[#E5484D]"
                    : wp.severity === "advisory"
                      ? "bg-[#E5A93C]"
                      : "bg-[#185A66]";
                return (
                  <Marker
                    key={`${wp.waypoint}-${idx}`}
                    longitude={wp.longitude}
                    latitude={wp.latitude}
                    anchor="bottom"
                  >
                    <div className="flex flex-col items-center">
                      <span className="mb-1 rounded-full border border-black/10 bg-white/95 px-2 py-0.5 font-mono text-[11px] font-medium text-[#111111] shadow-sm">
                        {wp.waypoint} · {wp.condition}
                      </span>
                      <span
                        className={`size-3.5 rounded-full border-2 border-white shadow ${bg}`}
                      />
                    </div>
                  </Marker>
                );
              })}
            </Map>
          )}
        </div>

        {/* Right Side: Actionable Corridor Breakdown */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge
                variant="outline"
                className="rounded-full border-[#3AA6B9]/35 bg-[#E4F4F7] font-mono text-xs font-medium text-[#185A66]"
              >
                {active.savings}
              </Badge>
              {geometry && (
                <span className="font-mono text-xs text-[#555555]">
                  {geometry.distanceKm} km · {geometry.driveHours}h OSRM road
                </span>
              )}
            </div>

            <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold text-[#9F1D22]">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Disruption &amp; SLA exposure</span>
                </span>
                <SourceBadge kind="simulated" />
              </div>
              <p className="mt-1 text-xs font-medium text-[#111111]">
                {active.delaySummary}
              </p>
            </div>

            <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold text-[#185A66]">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Recommended recovery option</span>
                </span>
                <SourceBadge kind="simulated" />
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
                    <span>Corridor weather</span>
                  </span>
                  <SourceBadge
                    kind={weather.sourceKind ?? (weather.source === "open-meteo" ? "live" : "fixture")}
                    cachedMinutesAgo={weather.cachedMinutesAgo}
                  />
                </div>
                <p className="mt-1 text-xs text-[#555555]">
                  {weather.waypoints
                    .map((w) => `${w.waypoint}: ${w.condition} (${w.windKmh} km/h)`)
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
