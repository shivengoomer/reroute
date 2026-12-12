"use client";
import Link from "next/link";
import { useWorkspace } from "./WorkspaceProvider";
import { RunStatusBadge } from "./StatusBadge";
import { formatDateTime } from "@/frontend/format";
export function CaseActivity({shipmentId}:{shipmentId:string}) {
 const {data,error,loading,reload}=useWorkspace();
 const runs=(data?.runs ?? []).filter(r=>r.shipmentId===shipmentId);
 const ids=new Set([shipmentId,...runs.map(r=>r.id)]);
 const entries=(data?.activity ?? []).filter(a=>a.entityId && ids.has(a.entityId));
 if(loading) return <p role="status" className="p-6 text-sm text-muted-foreground">Loading case history…</p>;
 if(error) return <div role="alert" className="space-y-3 p-6"><p>{error}</p><button onClick={()=>void reload()} className="text-primary underline">Retry case history</button></div>;
 return <div className="space-y-6"><section className="rounded-2xl border bg-white p-5"><h2 className="font-semibold">Investigation attempts</h2><p className="mt-1 text-sm text-muted-foreground">Saved attempts for this case. Cancelled attempts do not close it.</p><ul className="mt-4 divide-y">{runs.map(r=><li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><Link href={`/cases/${encodeURIComponent(shipmentId)}?run=${encodeURIComponent(r.id)}`} className="text-sm font-medium text-primary hover:underline">{r.mode==='preview'?'Deterministic comparison':'AI investigation'}</Link><p className="mt-1 text-xs text-muted-foreground">{formatDateTime(r.createdAt,data?.settings.timezone)}</p></div><RunStatusBadge status={r.status}/></li>)}</ul>{!runs.length && <p className="mt-4 text-sm text-muted-foreground">No investigation attempts yet.</p>}</section><section className="rounded-2xl border bg-white p-5"><h2 className="font-semibold">Case audit trail</h2><ol className="mt-4 divide-y">{entries.map(a=><li key={a.id} className="py-3"><p className="text-sm">{a.transition ? `${a.transition.from?.replaceAll("_", " ") ?? "Opened"} → ${a.transition.to.replaceAll("_", " ")}` : a.message}</p>{a.transition && <p className="text-sm text-muted-foreground">{a.transition.note}</p>}<p className="mt-1 text-xs text-muted-foreground">{a.actor} · {formatDateTime(a.createdAt,data?.settings.timezone)}</p></li>)}</ol>{!entries.length && <p className="mt-4 text-sm text-muted-foreground">No recorded actions for this case.</p>}<p className="mt-4 text-xs text-muted-foreground">Shows the most recent workspace records. <Link href="/history" className="text-primary underline">Open history</Link></p></section></div>;
}
