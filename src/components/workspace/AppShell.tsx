"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ChevronRight,
  CheckCircle2,
  ClipboardCheck,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { logoutUser } from "@/frontend/saas-api";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type NavItem = {
  label: string;
  href: string;
  matchPrefix?: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
};

function BrandMark() {
  return (
    <Link
      href="/dashboard"
      className="inline-flex items-center gap-2.5 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
    >
      <span className="flex size-7 items-center justify-center rounded-lg bg-[#151515]">
        <svg
          width="16"
          height="16"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6 22C11 22 11.5 10 17.5 10H24"
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M21 7L25 10L21 13"
            stroke="#01d7e4"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="7" cy="22" r="2.4" fill="#eaa700" />
        </svg>
      </span>
      <span className="font-sora text-[16px] tracking-[-0.02em] text-[#151515]">
        Reroute
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    data,
    user,
    isDemo,
    canMutate,
    pendingApprovalCount,
    refreshing,
    reload,
  } = useWorkspace();

  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const navItems: NavItem[] = React.useMemo(
    () => [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
      {
        label: "Shipments",
        href: "/shipments",
        matchPrefix: "/shipments",
        icon: Package,
      },
      {
        label: "AI Recovery",
        href: "/console",
        icon: Terminal,
      },
      {
        label: "Approvals",
        href: "/approvals",
        icon: ClipboardCheck,
        badgeCount: pendingApprovalCount > 0 ? pendingApprovalCount : undefined,
      },
      {
        label: "Runs",
        href: "/runs",
        matchPrefix: "/runs",
        icon: History,
      },
      {
        label: "Activity",
        href: "/activity",
        icon: Activity,
      },
      {
        label: "Checks",
        href: "/checks",
        matchPrefix: "/checks",
        icon: ShieldCheck,
      },
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
      },
    ],
    [pendingApprovalCount],
  );

  function isNavActive(item: NavItem): boolean {
    if (item.href === "/checks") {
      return pathname === "/checks" || pathname === "/evals";
    }
    if (item.matchPrefix) {
      return (
        pathname === item.href || pathname.startsWith(`${item.matchPrefix}/`)
      );
    }
    return pathname === item.href;
  }

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logoutUser();
      window.dispatchEvent(new Event("reroute:auth-changed"));
      router.push("/dashboard");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const workspaceLabel = isDemo
    ? "Demo mode · Seeded examples"
    : (data?.settings.workspaceName ?? "Workspace");

  function renderNavLinks(onNavigate?: () => void) {
    return (
      <nav aria-label="Workspace navigation" className="space-y-1">
        {navItems.map((item, index) => {
          const active = isNavActive(item);
          const Icon = item.icon;
          return (
            <React.Fragment key={item.href}>
              {(index === 0 || index === 4 || index === 6) && (
                <p
                  className={`px-3 pb-2 text-[10px] font-semibold tracking-[0.1em] text-[#898b8c] ${index ? "pt-6" : "pt-2"}`}
                >
                  {index === 0
                    ? "WORKSPACE"
                    : index === 4
                      ? "INSIGHTS"
                      : "MANAGE"}
                </p>
              )}
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`flex items-center justify-between gap-2 rounded-[10px] px-3 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515] ${
                  active
                    ? "bg-white text-[#151515] shadow-[0_1px_3px_#00000008] ring-1 ring-[#e5e5e5]"
                    : "text-[#3a3b3c] hover:bg-[#f0f0f0] hover:text-[#151515]"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badgeCount === "number" && (
                  <span
                    className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      active
                        ? "bg-white text-[#151515]"
                        : "bg-[#fff7e0] text-[#7a4200]"
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </Link>
            </React.Fragment>
          );
        })}
      </nav>
    );
  }

  function renderAccountFooter(onNavigate?: () => void) {
    return (
      <div className="space-y-3">
        <div className="rounded-[14px] border border-[#e5e5e5] bg-white p-3 text-[12px] text-[#646567]">
          <div className="flex items-center gap-1.5 font-semibold text-[#151515]">
            <CheckCircle2
              className="size-3.5 text-[#006772]"
              aria-hidden="true"
            />
            Approval protected
          </div>
          <p className="mt-1 leading-[1.45]">
            You review the route and price before any simulated booking.
          </p>
        </div>

        {user ? (
          <div className="flex items-center justify-between gap-2 rounded-[14px] border border-[#e5e5e5] bg-white px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-[#151515]">
                {user.name}
              </p>
              <p className="truncate text-[11.5px] text-[#646567]">
                <span className="capitalize font-medium text-[#3a3b3c]">
                  {user.role}
                </span>{" "}
                · {data?.settings.workspaceName ?? "Private"}
              </p>
            </div>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[#646567] transition-colors hover:bg-[#f5f5f5] hover:text-[#151515] disabled:opacity-50"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="rounded-[14px] border border-[#e5e5e5] bg-white p-3">
            <p className="text-[12px] font-semibold text-[#151515]">
              Demo workspace
            </p>
            <p className="mt-0.5 text-[11.5px] leading-[1.45] text-[#646567]">
              Seeded examples only. Sign in to manage private shipments.
            </p>
            <Link
              href="/login"
              onClick={onNavigate}
              className="mt-2.5 flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#151515] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-black"
            >
              <LogIn className="size-3.5" aria-hidden="true" />
              Sign in
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f8f8] text-[#151515] lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded-full bg-black px-5 py-3 text-white focus:not-sr-only"
      >
        Skip to content
      </a>
      {/* Persistent Light SaaS Sidebar (Desktop) */}
      <aside className="hidden border-r border-[#e5e5e5] bg-[#fbfbfb] px-3.5 py-5 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between lg:overflow-y-auto">
        <div className="space-y-5">
          <div className="px-2">
            <BrandMark />
          </div>
          <div className="mx-1 flex items-center justify-between gap-2 rounded-xl border border-[#e5e5e5] bg-white p-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">
                {isDemo
                  ? "Demo workspace"
                  : (data?.settings.workspaceName ?? "Your workspace")}
              </p>
              <p className="mt-1 text-[10px] text-[#898b8c]">
                {isDemo
                  ? "Explore the recovery workflow"
                  : "Shipment operations"}
              </p>
            </div>
          </div>
          {renderNavLinks()}
        </div>

        <div className="pt-4">{renderAccountFooter()}</div>
      </aside>

      {/* Main Content Column */}
      <div className="min-w-0 flex flex-col">
        {/* Top Operational Header Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#e5e5e5] bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex size-9 items-center justify-center rounded-[10px] border border-[#e5e5e5] bg-white text-[#151515] hover:bg-[#f4f7f7] lg:hidden"
            >
              <Menu className="size-4" aria-hidden="true" />
            </button>

            <div className="lg:hidden">
              <BrandMark />
            </div>

            <div className="hidden items-center gap-2 text-xs text-[#898b8c] lg:flex">
              <span>Workspace</span>
              <ChevronRight className="size-3" />
              <span className="font-medium text-[#151515]">
                {navItems.find(isNavActive)?.label ?? "Workspace"}
              </span>
            </div>
            <span
              className={`hidden sm:inline-flex lg:hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium ${
                isDemo
                  ? "border-[#eaa700]/45 bg-[#fff7e0] text-[#7a4200]"
                  : "border-[#e5e5e5] bg-[#f4f7f7] text-[#151515]"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  isDemo ? "bg-[#eaa700]" : "bg-[#00bbcb]"
                }`}
                aria-hidden="true"
              />
              <span className="truncate max-w-[260px]">{workspaceLabel}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => void reload()}
              aria-label="Refresh workspace data"
              className="h-9 rounded-full border-[#e5e5e5] bg-white px-3 text-[12.5px] font-medium text-[#3a3b3c] hover:bg-[#f4f7f7] hover:text-[#151515]"
            >
              <RefreshCw
                className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>

            {canMutate ? (
              <Link
                href="/shipments/new"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#000000] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#151515]"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">New shipment</span>
                <span className="sm:hidden">New</span>
              </Link>
            ) : isDemo ? (
              <Link
                href="/login"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#000000] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#151515]"
              >
                <LogIn className="size-3.5" aria-hidden="true" />
                <span>Sign in</span>
              </Link>
            ) : null}
          </div>
        </header>

        {/* Mobile Mode Strip */}
        <div className="border-b border-[#f0f0f0] bg-[#fbfbfb] px-4 py-1.5 text-[11.5px] text-[#646567] sm:hidden">
          {isDemo
            ? "Demo mode · Seeded example shipments only"
            : `${workspaceLabel} · Signed in as ${user?.name ?? ""}`}
        </div>

        <main id="main-content" className="min-w-0 flex-1 bg-[#f7f8f8]">
          <div className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Navigation Drawer Dialog */}
      <Dialog open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <DialogContent className="top-0 left-0 h-full max-h-screen w-[280px] max-w-[85vw] translate-x-0 translate-y-0 rounded-none rounded-r-[18px] border-r border-[#e5e5e5] bg-[#fbfbfb] p-5 flex flex-col justify-between">
          <div className="space-y-5">
            <DialogHeader className="text-left">
              <DialogTitle className="flex items-center">
                <BrandMark />
              </DialogTitle>
              <DialogDescription className="text-[12px] text-[#646567]">
                {isDemo
                  ? "Demo workspace (read-only examples)"
                  : workspaceLabel}
              </DialogDescription>
            </DialogHeader>
            {renderNavLinks(() => setMobileMenuOpen(false))}
          </div>
          <div className="pt-4">
            {renderAccountFooter(() => setMobileMenuOpen(false))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
