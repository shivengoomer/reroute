"use client";

import * as React from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  AlertTriangle,
  ArrowRight,
  CloudSun,
  Navigation,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SourceBadge } from "@/components/ui/source-badge";
import type { CorridorGeometryResult } from "@/lib/route-plausibility";
import type { CorridorKey, RouteWeatherResult } from "@/lib/route-weather";

interface CorridorPreset {
  id: CorridorKey;
  label: string;
  originName: string;
  destName: string;
  originCoord: [number, number];
  destCoord: [number, number];
  center: [number, number];
  zoom: number;
}

const CORRIDORS: readonly CorridorPreset[] = [
  {
    id: "jnpt-blr",
    label: "JNPT → Bengaluru",
    originName: "JNPT (Nhava Sheva)",
    destName: "Bengaluru ICD",
    originCoord: [72.9513, 18.9499],
    destCoord: [77.5946, 12.9716],
    center: [75.3, 15.9],
    zoom: 5,
  },
  {
    id: "mundra-ncr",
    label: "Mundra → Delhi NCR",
    originName: "Mundra Port",
    destName: "Delhi NCR ICD",
    originCoord: [69.7213, 22.8395],
    destCoord: [77.209, 28.6139],
    center: [73.5, 25.8],
    zoom: 4.8,
  },
  {
    id: "chennai-hyd",
    label: "Chennai → Hyderabad",
    originName: "Chennai Port",
    destName: "Hyderabad ICD",
    originCoord: [80.2707, 13.0827],
    destCoord: [78.4867, 17.385],
    center: [79.4, 15.2],
    zoom: 5.2,
  },
  {
    id: "rtm-muc",
    label: "Rotterdam → Munich",
    originName: "Rotterdam Quay",
    destName: "Munich Terminal",
    originCoord: [4.4777, 51.9244],
    destCoord: [11.582, 48.1351],
    center: [8.1, 50.0],
    zoom: 5,
  },
];

const OPENFREEMAP_LIBERTY_STYLE = "https://tiles.openfreemap.org/styles/liberty";

export function CorridorMapCard() {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<maplibregl.Map | null>(null);
  const markersRef = React.useRef<maplibregl.Marker[]>([]);

  const [selectedId, setSelectedId] = React.useState<CorridorKey>("jnpt-blr");
  const [geometry, setGeometry] = React.useState<CorridorGeometryResult | null>(
    null,
  );
  const [weather, setWeather] = React.useState<RouteWeatherResult | null>(null);
  const [mapError, setMapError] = React.useState<string | null>(null);
  const [mapReady, setMapReady] = React.useState(false);
  const [retryTick, setRetryTick] = React.useState(0);

  const active =
    CORRIDORS.find((c) => c.id === selectedId) ?? CORRIDORS[0];

  // Fetch OSRM route geometry + Open-Meteo weather
  React.useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch(`/api/corridors?id=${encodeURIComponent(selectedId)}`, {
        signal: controller.signal,
      }).then((r) => {
        if (!r.ok) throw new Error(`Corridor API returned ${r.status}`);
        return r.json() as Promise<CorridorGeometryResult>;
      }),
      fetch(`/api/weather?corridor=${encodeURIComponent(selectedId)}`, {
        signal: controller.signal,
      }).then((r) =>
        r.ok ? (r.json() as Promise<RouteWeatherResult>) : null,
      ),
    ])
      .then(([geomData, weatherData]) => {
        if (controller.signal.aborted) return;
        setGeometry(geomData);
        if (weatherData) setWeather(weatherData);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setMapError(
          err instanceof Error ? err.message : "Failed to load corridor data.",
        );
      });

    return () => controller.abort();
  }, [selectedId, retryTick]);

  // Initialize MapLibre GL imperatively on client mount
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: maplibregl.Map | null = null;
    try {
      map = new maplibregl.Map({
        container,
        style: OPENFREEMAP_LIBERTY_STYLE,
        center: active.center,
        zoom: active.zoom,
      });
      map.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
        "top-right",
      );
      map.on("load", () => {
        setMapReady(true);
        setMapError(null);
      });
      map.on("error", () => {
        setMapError("Map tiles failed to load. Check network or retry.");
      });
      mapRef.current = map;
    } catch {
      queueMicrotask(() =>
        setMapError("WebGL map context is unavailable in this browser."),
      );
    }

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      mapRef.current = null;
      setMapReady(false);
      map?.remove();
    };
    // Re-initialize only on explicit retry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryTick]);

  // Update GeoJSON sources, layers, markers, and fitBounds inside loaded map
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const coords =
      geometry && geometry.corridorId === active.id && geometry.coordinates.length >= 2
        ? geometry.coordinates
        : [];

    const routeData: GeoJSON.Feature<GeoJSON.LineString> = {
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates: coords },
    };
    const existingRoute = map.getSource("osrm-route") as
      | maplibregl.GeoJSONSource
      | undefined;
    if (existingRoute) {
      existingRoute.setData(routeData);
    } else {
      map.addSource("osrm-route", { type: "geojson", data: routeData });
      map.addLayer({
        id: "osrm-route-casing",
        type: "line",
        source: "osrm-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#185A66",
          "line-width": 7,
          "line-opacity": 0.28,
        },
      });
      map.addLayer({
        id: "osrm-route-line",
        type: "line",
        source: "osrm-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#3AA6B9",
          "line-width": 3.5,
          "line-opacity": 0.95,
        },
      });
    }

    // Clear and re-create origin/destination markers
    markersRef.current.forEach((m) => m.remove());
    const originMarker = new maplibregl.Marker({ color: "#E5484D" })
      .setLngLat(active.originCoord)
      .setPopup(new maplibregl.Popup({ offset: 20 }).setText(active.originName))
      .addTo(map);
    const destMarker = new maplibregl.Marker({ color: "#185A66" })
      .setLngLat(active.destCoord)
      .setPopup(new maplibregl.Popup({ offset: 20 }).setText(active.destName))
      .addTo(map);
    markersRef.current = [originMarker, destMarker];

    // Fit map bounds to route with padding
    const bounds = new maplibregl.LngLatBounds();
    for (const [lng, lat] of coords) {
      bounds.extend([lng, lat]);
    }
    map.fitBounds(bounds, { padding: 56, duration: 600 });
  }, [active, geometry, mapReady]);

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
                  Road &amp; weather explorer
                </CardTitle>
                {geometry && (
                  <SourceBadge
                    kind={geometry.sourceKind}
                    cachedMinutesAgo={geometry.cachedMinutesAgo}
                  />
                )}
              </div>
              <CardDescription className="text-xs text-[#555555]">
                OpenFreeMap Liberty vector tiles with OSRM highway geometry and
                Open-Meteo signals when available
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
                  onClick={() => {
                    setMapError(null);
                    setGeometry(null);
                    setWeather(null);
                    setSelectedId(corridor.id);
                  }}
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
        {/* MapLibre GL Canvas with explicit h-[340px] w-full and Retry error overlay */}
        <div className="relative h-[340px] w-full overflow-hidden rounded-[20px] border border-black/[0.08] bg-[#F7F5F2] lg:col-span-7">
          <div ref={containerRef} className="h-[340px] w-full" />

          {mapError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#F7F5F2]/95 p-6 text-center">
              <AlertTriangle className="h-6 w-6 text-[#9F1D22]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#111111]">
                  Map unavailable
                </p>
                <p className="max-w-sm text-xs text-[#555555]">{mapError}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setMapError(null);
                  setRetryTick((t) => t + 1);
                }}
                className="gap-1.5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry map
              </Button>
            </div>
          )}

          {/* Legend overlay */}
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex items-center gap-3 rounded-full border border-black/10 bg-white/95 px-3 py-1 font-mono text-[11px] text-[#111111] shadow-sm">

            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 border-t-2 border-dashed border-[#E5484D]" />
              Delayed baseline
            </span>
          </div>
        </div>

        {/* Right Side: Actionable Corridor Breakdown */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">

              {geometry && <div className="text-xs"><p className="font-semibold">{geometry.distanceKm} km · {geometry.driveHours}h driving estimate</p><p className="mt-1 text-muted-foreground">OSRM car profile. This is not a carrier quote or a truck delivery commitment.</p></div>}

            </div>

            <p className="rounded-xl border p-3 text-xs text-muted-foreground">This explorer shows road and weather signals for the selected corridor. Shipment costs and recommendations appear only in a saved case.</p>

            {weather && (
              <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#111111]">
                  <span className="inline-flex items-center gap-1.5">
                    <CloudSun className="h-3.5 w-3.5 text-[#185A66]" aria-hidden="true" />
                    <span>Corridor weather</span>
                  </span>
                  <SourceBadge
                    kind={
                      weather.sourceKind ??
                      (weather.source === "open-meteo" ? "live" : "fixture")
                    }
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
              href="/cases"
              className="clay-pill-dark inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium transition-all"
            >
              Open saved cases
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
