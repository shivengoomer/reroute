"use client";

import * as React from "react";
import Link from "next/link";
import { computeSlaPenaltyCents } from "@/lib/policy";
import { shipmentCorridor } from "@/lib/shipment-corridor";
import { shipmentMapPageSchema, WORKSPACE_SHIPMENT_LIMIT, type ShipmentView } from "@/lib/saas-contracts";
import { fetchJson } from "@/frontend/saas-api";
import { formatCurrencyCents, formatMode } from "@/frontend/format";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  AlertTriangle,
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
}

const CORRIDORS: readonly CorridorPreset[] = [
  {
    id: "jnpt-blr",
    label: "JNPT → Bengaluru",
    originName: "JNPT (Nhava Sheva)",
    destName: "Bengaluru ICD",
    originCoord: [72.9513, 18.9499],
    destCoord: [77.5946, 12.9716],
  },
  {
    id: "mundra-ncr",
    label: "Mundra → Delhi NCR",
    originName: "Mundra Port",
    destName: "Delhi NCR ICD",
    originCoord: [69.7213, 22.8395],
    destCoord: [77.209, 28.6139],
  },
  {
    id: "chennai-hyd",
    label: "Chennai → Hyderabad",
    originName: "Chennai Port",
    destName: "Hyderabad ICD",
    originCoord: [80.2707, 13.0827],
    destCoord: [78.4867, 17.385],
  },
  {
    id: "rtm-muc",
    label: "Rotterdam → Munich",
    originName: "Rotterdam Quay",
    destName: "Munich Terminal",
    originCoord: [4.4777, 51.9244],
    destCoord: [11.582, 48.1351],
  },
];

const OPENFREEMAP_LIBERTY_STYLE =
  "https://tiles.openfreemap.org/styles/liberty";

type RouteFilter = "all" | "other" | CorridorKey;
type StatusFilter = "all" | "open" | "late" | "approval" | "closed" | "archived";

const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "open", label: "Open" },
  { value: "late", label: "Projected late" },
  { value: "approval", label: "Awaiting approval" },
  { value: "closed", label: "Closed" },
  { value: "archived", label: "Archived" },
];

function matchesStatus(shipment: ShipmentView, filter: StatusFilter) {
  const archived = shipment.status === "archived";
  const closed = !archived && Boolean(shipment.workflow.closure);
  const open = !archived && !closed;
  switch (filter) {
    case "open": return open;
    case "late": return open && shipment.currentEtaDays > shipment.deadlineDays;
    case "approval": return open && shipment.caseStatus === "PENDING_APPROVAL";
    case "closed": return closed;
    case "archived": return archived;
    default: return true;
  }
}

export function CorridorMapCard({ shipments: recentShipments }: { shipments: readonly ShipmentView[] }) {
  const routeSelectId = React.useId();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<maplibregl.Map | null>(null);
  const markersRef = React.useRef<maplibregl.Marker[]>([]);

  const [routeFilter, setRouteFilter] = React.useState<RouteFilter>("all");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [search, setSearch] = React.useState("");
  const [selectedCaseId, setSelectedCaseId] = React.useState<string | null>(null);
  const [allShipments, setAllShipments] = React.useState<ShipmentView[] | null>(null);
  const [listError, setListError] = React.useState(false);
  const [listRetry, setListRetry] = React.useState(0);
  const needsMore = recentShipments.length >= WORKSPACE_SHIPMENT_LIMIT;
  const shipments = needsMore && allShipments ? allShipments : recentShipments;

  React.useEffect(() => {
    if (!needsMore) return;
    const controller = new AbortController();
    async function loadAll() {
      const result: ShipmentView[] = [];
      let after: string | null = null;
      do {
        const url: string = `/api/shipments?view=map${after ? `&after=${encodeURIComponent(after)}` : ""}`;
        const page = await fetchJson(url, { signal: controller.signal }, shipmentMapPageSchema);
        result.push(...page.shipments);
        after = page.nextCursor;
      } while (after);
      if (!controller.signal.aborted) {
        setAllShipments(result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
        setListError(false);
      }
    }
    void loadAll().catch(() => {
      if (!controller.signal.aborted) setListError(true);
    });
    return () => controller.abort();
  }, [needsMore, recentShipments, listRetry]);
  const [geometry, setGeometry] = React.useState<CorridorGeometryResult | null>(
    null,
  );
  const [weather, setWeather] = React.useState<RouteWeatherResult | null>(null);
  const [mapError, setMapError] = React.useState<string | null>(null);
  const [routeUnavailable, setRouteUnavailable] = React.useState(false);
  const [routeRetry, setRouteRetry] = React.useState(0);
  const [mapReady, setMapReady] = React.useState(false);
  const [retryTick, setRetryTick] = React.useState(0);

  const active = CORRIDORS.find((corridor) => corridor.id === routeFilter);
  const selectedId = active?.id;
  const searched = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return shipments.flatMap((shipment) => {
      if (!matchesStatus(shipment, statusFilter)) return [];
      const text = [shipment.reference, shipment.customerName, shipment.origin, shipment.destination].join(" ").toLowerCase();
      if (!text.includes(query)) return [];
      return [{ shipment, corridor: shipmentCorridor(shipment.origin, shipment.destination) }];
    });
  }, [shipments, statusFilter, search]);
  const counts = React.useMemo(() => {
    const result = new Map<CorridorKey | null, number>();
    for (const { corridor } of searched) result.set(corridor, (result.get(corridor) ?? 0) + 1);
    return result;
  }, [searched]);
  const matches = searched.filter(({ corridor }) => routeFilter === "all" || corridor === (routeFilter === "other" ? null : routeFilter));
  const selectedCase = matches.find(({ shipment }) => shipment.id === selectedCaseId)?.shipment;

  function selectRoute(route: RouteFilter) {
    setGeometry(null);
    setWeather(null);
    setRouteUnavailable(false);
    setRouteFilter(route);
    setSelectedCaseId(null);
  }

  // Fetch OSRM route geometry + Open-Meteo weather
  React.useEffect(() => {
    if (!selectedId) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    void fetch(`/api/corridors?id=${encodeURIComponent(selectedId)}`, options)
      .then(async (response) => {
        if (!response.ok) throw new Error("Road provider unavailable");
        return (await response.json()) as CorridorGeometryResult;
      })
      .then((result) => {
        if (!controller.signal.aborted) {
          setGeometry(result);
          setRouteUnavailable(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setRouteUnavailable(true);
      });

    void fetch(
      `/api/weather?corridor=${encodeURIComponent(selectedId)}`,
      options,
    )
      .then(async (response) =>
        response.ok ? ((await response.json()) as RouteWeatherResult) : null,
      )
      .then((result) => {
        if (!controller.signal.aborted) setWeather(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setWeather(null);
      });

    return () => controller.abort();
  }, [selectedId, routeRetry]);

  // Initialize MapLibre GL imperatively on client mount
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: maplibregl.Map | null = null;
    try {
      maplibregl.setWorkerUrl(
        new URL("/maplibre-worker.mjs", window.location.origin).href,
      );
      map = new maplibregl.Map({
        container,
        style: OPENFREEMAP_LIBERTY_STYLE,
        center: [40, 30],
        zoom: 2,
        scrollZoom: false,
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
        if (map?.loaded()) return;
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
  }, [retryTick]);

  // The overview connects known endpoints. Only a selected corridor can show road geometry.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const overview = CORRIDORS.filter(({ id }) => counts.has(id));
    const visible = active ? [active] : routeFilter === "all" ? overview : [];
    const bounds = new maplibregl.LngLatBounds();
    const routeData: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
      type: "FeatureCollection",
      features: visible.map((corridor) => {
        const road = geometry?.corridorId === corridor.id && geometry.sourceKind !== "fixture" && geometry.coordinates.length >= 2;
        const coordinates = road ? geometry.coordinates : [corridor.originCoord, corridor.destCoord];
        for (const coordinate of coordinates) bounds.extend(coordinate);
        return {
          type: "Feature",
          properties: { road },
          geometry: { type: "LineString", coordinates },
        };
      }),
    };
    const source = map.getSource<maplibregl.GeoJSONSource>("case-corridors");
    if (source) {
      source.setData(routeData);
    } else {
      map.addSource("case-corridors", { type: "geojson", data: routeData });
      map.addLayer({
        id: "case-overview-lines", type: "line", source: "case-corridors",
        filter: ["==", ["get", "road"], false],
        paint: { "line-color": "#50769d", "line-width": 2.5, "line-dasharray": [2, 2] },
      });
      map.addLayer({
        id: "case-road-lines", type: "line", source: "case-corridors",
        filter: ["==", ["get", "road"], true],
        paint: { "line-color": "#0068c7", "line-width": 4 },
      });
    }

    markersRef.current.forEach((marker) => marker.remove());
    if (active) {
      markersRef.current = [
        { label: `Origin: ${active.originName}`, coords: active.originCoord, color: "#9d493f" },
        { label: `Destination: ${active.destName}`, coords: active.destCoord, color: "#0068c7" },
      ].map(({ label, coords, color }) => {
        const marker = new maplibregl.Marker({ color })
          .setLngLat(coords)
          .setPopup(new maplibregl.Popup({ offset: 20 }).setText(label))
          .addTo(map);
        marker.getElement().setAttribute("aria-label", label);
        return marker;
      });
    } else {
      markersRef.current = visible.map((corridor) => {
        const count = counts.get(corridor.id) ?? 0;
        const marker = document.createElement("button");
        marker.type = "button";
        marker.textContent = String(count);
        marker.setAttribute("aria-label", `Show ${corridor.label} cases (${count})`);
        marker.className = "grid size-8 cursor-pointer place-items-center rounded-full border-2 border-white bg-[#0068c7] text-xs font-semibold text-white shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0068c7]";
        marker.addEventListener("click", () => {
          setRouteFilter(corridor.id);
          setSelectedCaseId(null);
          document.getElementById(routeSelectId)?.focus();
        });
        return new maplibregl.Marker({ element: marker }).setLngLat(corridor.destCoord).addTo(map);
      });
    }
    if (bounds.isEmpty()) {
      map.jumpTo({ center: [40, 30], zoom: 2 });
    } else {
      map.fitBounds(bounds, {
        padding: 46,
        maxZoom: 7,
        duration: active && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 420 : 0,
      });
    }
  }, [active, counts, geometry, mapReady, routeFilter, routeSelectId]);

  return (
    <Card className="min-w-0 gap-0 overflow-hidden rounded-2xl border-[#e6e4e1] bg-white py-0 shadow-none">
      <CardHeader className="gap-2 border-b border-[#e6e4e1] px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#22211f]">
              <Navigation className="size-4 text-[#615d59]" aria-hidden="true" />
              Route map
            </h2>
            <CardDescription className="mt-1 text-xs">
              Browse shipments by lane and compare their saved quotes.
            </CardDescription>
          </div>
          {geometry && <SourceBadge kind={geometry.sourceKind} cachedMinutesAgo={geometry.cachedMinutesAgo} />}
        </div>
        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-xs font-medium">
            Corridor
            <NativeSelect id={routeSelectId} value={routeFilter} onChange={(event) => {
              const value = event.target.value;
              if (value === "all" || value === "other") selectRoute(value);
              else {
                const corridor = CORRIDORS.find(({ id }) => id === value);
                if (corridor) selectRoute(corridor.id);
              }
            }} className="h-10 w-full min-w-0 bg-white px-2.5 text-sm">
              <option value="all">All corridors ({searched.length})</option>
              {CORRIDORS.map(({ id, label }) => <option key={id} value={id}>{label} ({counts.get(id) ?? 0})</option>)}
              <option value="other">Other locations ({counts.get(null) ?? 0})</option>
            </NativeSelect>
          </label>
          <label className="grid min-w-0 gap-1 text-xs font-medium">
            Case status
            <NativeSelect value={statusFilter} onChange={(event) => {
              const filter = statusFilters.find(({ value }) => value === event.target.value);
              if (filter) setStatusFilter(filter.value);
            }} className="h-10 w-full min-w-0 bg-white px-2.5 text-sm">
              {statusFilters.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect>
          </label>
          <Input aria-label="Search map cases" placeholder="Search case, customer, or location" value={search} onChange={(event) => setSearch(event.target.value)} className="h-10 min-w-0 text-sm sm:col-span-2" />
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="relative h-[260px] w-full bg-[#f1efec] sm:h-[300px]">
          <div ref={containerRef} className="h-full w-full [&_.maplibregl-canvas]:saturate-[.75]" aria-label={active ? `Map of ${active.label}` : "Shipment corridor overview map"} />
          {!mapReady && !mapError && (
            <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center bg-[#f1efec] text-sm text-[#635665]">Loading map…</div>
          )}
          {mapError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#f1efec] p-5 text-center">
              <AlertTriangle className="size-5 text-[#9F1D22]" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#321633]">Map unavailable</p>
                <p className="mt-1 text-xs text-muted-foreground">{active?.label ?? "Shipment corridors"}</p>
                <p className="mt-1 text-xs text-muted-foreground">{mapError}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => {
                setMapError(null);
                setRetryTick((tick) => tick + 1);
              }}><RefreshCw aria-hidden="true" /> Retry map</Button>
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-[#e6e4e1] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 text-xs">
            <div>
              <p className="font-semibold">{active?.label ?? (routeFilter === "other" ? "Other locations" : "All corridors")}</p>
              <p role="status" className="mt-1 text-muted-foreground">{matches.length} of {shipments.length} cases</p>
            </div>
            {geometry && <p className="tabular-nums text-muted-foreground">{geometry.sourceKind === "fixture" ? "Reference estimate · " : ""}{geometry.distanceKm} km · {geometry.driveHours}h by car</p>}
            {routeUnavailable && (
              <div role="status" className="flex items-center gap-2 text-muted-foreground">
                Road estimate unavailable
                <Button variant="outline" size="sm" onClick={() => {
                  setRouteUnavailable(false);
                  setRouteRetry((tick) => tick + 1);
                }}>Retry route</Button>
              </div>
            )}
          </div>
          {needsMore && !allShipments && !listError && <p role="status" className="text-xs text-muted-foreground">Loading older cases…</p>}
          {needsMore && listError && (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-xs">
              Some cases could not be loaded.
              <Button type="button" size="sm" variant="outline" onClick={() => {
                setListError(false);
                setListRetry((value) => value + 1);
              }}>Retry loading cases</Button>
            </div>
          )}
          {matches.length ? (
            <ul aria-label="Cases matching map filters" className="max-h-80 divide-y overflow-y-auto overscroll-contain rounded-lg border border-[#e6e4e1]">
              {matches.map(({ shipment, corridor }) => (
                <li key={shipment.id}>
                  <button type="button" aria-pressed={shipment.id === selectedCaseId} onClick={() => setSelectedCaseId(shipment.id === selectedCaseId ? null : shipment.id)} className="flex w-full flex-wrap items-start justify-between gap-x-3 gap-y-1 px-3 py-2.5 text-left text-xs hover:bg-[#f7fbff] aria-pressed:bg-[#edf5ff] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="block font-semibold text-[#0068c7]">{shipment.reference}</span>
                      <span className="mt-0.5 block text-muted-foreground">{shipment.origin} → {shipment.destination}</span>
                    </span>
                    <span className="shrink-0 text-muted-foreground">{shipment.routes.length} quotes{!corridor && " · Map location unavailable"}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-xl border border-dashed px-3 py-4 text-xs text-muted-foreground">No cases match these filters.</p>}
          {selectedCase && <CaseOptions key={selectedCase.id} shipment={selectedCase} onShowCorridor={(id) => {
            if (id === routeFilter) return;
            setRouteFilter(id);
            setGeometry(null);
            setWeather(null);
            setRouteUnavailable(false);
          }} />}
          {weather && (
            <div className="rounded-xl bg-[#f6f5f4] px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5"><CloudSun className="size-4 text-[#615d59]" aria-hidden="true" /> Weather</span>
                <SourceBadge kind={weather.sourceKind ?? (weather.source === "open-meteo" ? "live" : "fixture")} cachedMinutesAgo={weather.cachedMinutesAgo} />
              </div>
              <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                {weather.waypoints.map((waypoint) => <li key={waypoint.waypoint}>{waypoint.waypoint} · {waypoint.condition}</li>)}
              </ul>
            </div>
          )}
          <p className="text-[11px] leading-snug text-muted-foreground">Dashed lines connect corridor endpoints. Road and weather estimates are advisory.</p>
        </div>
      </CardContent>
    </Card>
  );
}


function CaseOptions({ shipment, onShowCorridor }: { shipment: ShipmentView; onShowCorridor: (id: CorridorKey) => void }) {
  const corridor = shipmentCorridor(shipment.origin, shipment.destination);
  const money = (cents: number) => formatCurrencyCents(cents, shipment.currency);
  const penalty = (etaDays: number) => computeSlaPenaltyCents({ ...shipment, etaDays });

  return (
    <section aria-label={`Route options for ${shipment.reference}`} className="workbench-enter space-y-3 rounded-xl border border-[#e8deea] bg-[#fcf9fc] p-3 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{shipment.reference} · Delivery options</h3>
          <p className="mt-1 text-muted-foreground">Deadline day {shipment.deadlineDays} · Budget {money(shipment.budgetCapCents)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {corridor && <Button type="button" size="sm" variant="outline" onClick={() => onShowCorridor(corridor)}>Show corridor</Button>}
          <Button asChild size="sm" variant="outline"><Link href={`/cases/${encodeURIComponent(shipment.id)}`}>Open case</Link></Button>
        </div>
      </div>
      <dl className="divide-y rounded-lg border bg-white px-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2 py-2">
          <dt><span className="font-semibold">Keep current route</span><span className="ml-1 text-muted-foreground">· ETA day {shipment.currentEtaDays}</span></dt>
          <dd className="tabular-nums">{money(penalty(shipment.currentEtaDays))} late fees</dd>
        </div>
        {shipment.routes.map((route) => {
          const lateFee = penalty(route.etaDays);
          const total = route.priceCents + lateFee;
          return (
            <div key={route.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
              <dt className="min-w-0 [overflow-wrap:anywhere]">
                <span className="font-semibold">{route.carrier} · {route.id}</span>
                <span className="mt-0.5 block text-muted-foreground">{formatMode(route.mode)} · ETA day {route.etaDays} · {money(route.priceCents)} quote + {money(lateFee)} late fees</span>
              </dt>
              <dd className="text-right tabular-nums">
                <span className="font-semibold">{money(total)}</span>
                <span className={`block ${total > shipment.budgetCapCents ? "text-[#8d4c14]" : "text-[#245d4b]"}`}>{total > shipment.budgetCapCents ? "Over budget" : "Within budget"}</span>
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="text-muted-foreground">Use the case to verify the facts, record a decision, or escalate.</p>
    </section>
  );
}
