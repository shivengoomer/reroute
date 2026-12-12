import type { Metadata } from "next";
import { CaseWorkspaceView } from "@/components/workspace/CaseWorkspaceView";
export const metadata: Metadata = { title: "Recovery case — Reroute" };
export default async function CasePage({ params, searchParams }: { params: Promise<{id:string}>; searchParams: Promise<{run?:string;auto?:string;tab?:string}> }) {
 const {id}=await params; const query=await searchParams;
 return <CaseWorkspaceView key={id} shipmentId={id} openInvestigation={query.tab === "investigation"} initialRunId={query.run} autoStart={query.auto === "live" || query.auto === "preview" ? query.auto : undefined} />;
}
