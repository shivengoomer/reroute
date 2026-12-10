import { Badge } from "@/components/ui/badge";

export type DataSourceKind = "live" | "cached" | "fixture" | "simulated";

export function SourceBadge({
  kind,
  cachedMinutesAgo,
  className = "",
}: {
  kind: DataSourceKind;
  cachedMinutesAgo?: number;
  className?: string;
}) {
  const label =
    kind === "live"
      ? "Live"
      : kind === "cached"
        ? `Cached (${cachedMinutesAgo ?? 0}m ago)`
        : kind === "simulated"
          ? "Simulated"
          : "Fixture";

  const tone =
    kind === "live"
      ? "border-[#3AA6B9]/40 bg-[#E4F4F7] text-[#185A66]"
      : kind === "cached"
        ? "border-[#E5A93C]/40 bg-[#FBF2DF] text-[#8A5200]"
        : "border-black/[0.1] bg-[#F7F5F2] text-[#555555]";

  return (
    <Badge
      variant="outline"
      className={`rounded-full font-mono text-xs font-medium ${tone} ${className}`}
    >
      {label}
    </Badge>
  );
}
