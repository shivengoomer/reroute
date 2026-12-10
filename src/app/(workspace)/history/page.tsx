import type { Metadata } from "next";
import { HistoryView } from "@/components/workspace/HistoryView";
export const metadata: Metadata = { title: "History — Reroute" };
export default function HistoryPage() { return <HistoryView />; }
