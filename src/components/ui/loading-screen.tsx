import { RerouteMark } from "@/components/RerouteMark";
import { Skeleton } from "@/components/ui/skeleton";

export function ScreenLoader({ label = "Opening Reroute…", auth = false }: { label?: string; auth?: boolean }) {
  return (
    <div className="grid min-h-[100svh] place-items-center bg-background px-5 py-8 text-foreground">
      <div className={auth ? "w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8" : "w-full max-w-72 text-center"}>
        <div className={auth ? "flex items-center gap-3" : "flex flex-col items-center gap-4"}>
          <RerouteMark className={auth ? "size-9" : "size-12 rounded-2xl"} />
          <p className="text-sm font-medium" role="status">{label}</p>
        </div>
        {auth ? (
          <div aria-hidden="true" className="mt-8 space-y-4">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-full" />
          </div>
        ) : (
          <div aria-hidden="true" className="mx-auto mt-5 flex w-16 justify-center gap-1.5">
            <span className="size-1.5 rounded-full bg-[#78a9a7] motion-safe:animate-pulse" />
            <span className="size-1.5 rounded-full bg-[#78a9a7] motion-safe:animate-pulse [animation-delay:160ms]" />
            <span className="size-1.5 rounded-full bg-[#78a9a7] motion-safe:animate-pulse [animation-delay:320ms]" />
          </div>
        )}
      </div>
    </div>
  );
}

type LoadingLayout = "list" | "form" | "detail" | "dashboard";

export function LoadingPanel({ label, layout = "list", heading = false }: {
  label: string;
  layout?: LoadingLayout;
  heading?: boolean;
}) {
  return (
    <section className="space-y-4">
      <p role="status" className="text-sm font-medium text-muted-foreground">{label}</p>
      <div aria-hidden="true" className="space-y-3">
        {heading && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Skeleton className="h-7 w-48 max-w-full" />
            <Skeleton className="h-9 w-28 rounded-full" />
          </div>
        )}
        {(layout === "dashboard" || layout === "detail") && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="space-y-3 rounded-xl border border-border bg-card p-4">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-6 w-10" />
              </div>
            ))}
          </div>
        )}
        <div className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
          {layout === "form" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-10 rounded-lg" />
                </div>
              ))}
              <Skeleton className="h-20 rounded-lg sm:col-span-2" />
            </div>
          ) : layout === "dashboard" ? (
            <Skeleton className="h-64 rounded-xl sm:h-80" />
          ) : (
            Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex items-center gap-3 border-b border-border pb-3 last:border-0 last:pb-0">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <Skeleton className="h-3 w-36 max-w-[50%]" />
                <Skeleton className="ml-auto h-3 w-14 shrink-0" />
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
