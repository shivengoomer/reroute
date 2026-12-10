"use client";

import * as React from "react";
import { MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SourceBadge } from "@/components/ui/source-badge";
import type { GeocodeResult } from "@/lib/geocoding";

export function LocationAutocompleteInput({
  id,
  value,
  onChange,
  placeholder,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [results, setResults] = React.useState<GeocodeResult[]>([]);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.length < 3 || !open) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then((r) =>
          r.ok ? (r.json() as Promise<{ results: GeocodeResult[] }>) : null,
        )
        .then((payload) => {
          if (!controller.signal.aborted && payload?.results) {
            setResults(payload.results);
          }
        })
        .catch(() => {});
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  return (
    <div className="relative">
      <Input
        id={id}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
      />
      {open && results.length > 0 && (
        <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-[14px] border border-black/[0.08] bg-white p-1.5 shadow-lg">
          {results.map((item, idx) => (
            <button
              key={`${item.lat}-${item.lon}-${idx}`}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item.displayName.split(",").slice(0, 2).join(", ").trim());
                setOpen(false);
              }}
              className="flex w-full items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-left text-xs text-[#111111] hover:bg-[#F7F5F2]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#185A66]" />
                <span className="truncate">{item.displayName}</span>
              </span>
              <SourceBadge
                kind={item.sourceKind}
                cachedMinutesAgo={item.cachedMinutesAgo}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
