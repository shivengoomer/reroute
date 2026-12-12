"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  CheckSquare,
  FlaskConical,
  History,
  LayoutDashboard,
  Plus,
  Settings,
  SlidersHorizontal,
  Terminal,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useWorkspace } from "./WorkspaceProvider";

const PAGES = [
  { label: "Overview Dashboard", href: "/dashboard", icon: LayoutDashboard, shortcut: "G O" },
  { label: "Cases", href: "/cases", icon: Briefcase, shortcut: "G C" },
  { label: "Approvals", href: "/approvals", icon: CheckSquare, shortcut: "G A" },
  { label: "Start a recovery case", href: "/intake", icon: Terminal, shortcut: "G N" },
  { label: "New Intake", href: "/intake", icon: Plus, shortcut: "G I" },
  { label: "History", href: "/history", icon: History, shortcut: "G H" },
  { label: "Eval Suite", href: "/evals", icon: FlaskConical, shortcut: "G E" },
  { label: "System Checks", href: "/checks", icon: SlidersHorizontal },
  { label: "Settings", href: "/settings", icon: Settings },
] as const;

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { data } = useWorkspace();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  const navigate = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const shipments = data?.shipments ?? [];
  const runs = data?.runs ?? [];

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Jump to a page, shipment case, or run..." />
      <CommandList>
        <CommandEmpty>No matching pages, cases, or runs found.</CommandEmpty>
        <CommandGroup heading="Workspace Pages">
          {PAGES.map((page) => {
            const Icon = page.icon;
            return (
              <CommandItem
                key={page.href}
                value={`${page.label} ${page.href}`}
                onSelect={() => navigate(page.href)}
              >
                <Icon className="h-4 w-4 text-[#555555]" />
                <span>{page.label}</span>
                {"shortcut" in page && page.shortcut && (
                  <CommandShortcut>{page.shortcut}</CommandShortcut>
                )}
              </CommandItem>
            );
          })}
        </CommandGroup>

        {shipments.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Shipment Cases">
              {shipments.slice(0, 8).map((s) => (
                <CommandItem
                  key={s.id}
                  value={`${s.reference} ${s.customerName} ${s.origin} ${s.destination}`}
                  onSelect={() => navigate(`/cases/${encodeURIComponent(s.id)}`)}
                >
                  <Briefcase className="h-4 w-4 text-[#185A66]" />
                  <span className="font-mono text-xs font-semibold">
                    {s.reference}
                  </span>
                  <span className="truncate text-xs text-[#555555]">
                    {s.origin} → {s.destination}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {runs.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Recent Runs">
              {runs.slice(0, 6).map((r) => (
                <CommandItem
                  key={r.id}
                  value={`run ${r.id} ${r.scenarioId} ${r.status}`}
                  onSelect={() => navigate(`/runs/${encodeURIComponent(r.id)}`)}
                >
                  <Terminal className="h-4 w-4 text-[#555555]" />
                  <span className="font-mono text-xs">{r.id.slice(0, 12)}</span>
                  <span className="text-xs text-[#555555]">{r.status}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
