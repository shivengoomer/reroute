import type { Metadata } from "next";
import { CaseListView } from "@/components/workspace/CaseListView";
export const metadata: Metadata = { title: "Recovery cases — Reroute" };
export default function CasesPage() { return <CaseListView />; }
