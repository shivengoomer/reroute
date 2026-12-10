"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { fetchAuthMe, logoutUser } from "@/frontend/saas-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

interface ShellUser {
  name: string;
  email: string;
  role: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: (pathname: string) => boolean;
}

const PRIMARY_NAV: readonly NavItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === "/dashboard" || pathname === "/",
  },
  {
    label: "Recovery cases",
    href: "/cases",
    icon: FolderKanban,
    isActive: (pathname) =>
      pathname === "/cases" ||
      pathname.startsWith("/cases/") ||
      pathname === "/shipments" ||
      pathname.startsWith("/shipments/") ||
      pathname === "/console" ||
      pathname.startsWith("/console/"),
  },
  {
    label: "Approvals",
    href: "/approvals",
    icon: CheckSquare,
    isActive: (pathname) =>
      pathname === "/approvals" || pathname.startsWith("/approvals/"),
  },
  {
    label: "History",
    href: "/history",
    icon: History,
    isActive: (pathname) =>
      pathname === "/history" ||
      pathname.startsWith("/history/") ||
      pathname === "/runs" ||
      pathname.startsWith("/runs/") ||
      pathname === "/activity" ||
      pathname.startsWith("/activity/"),
  },
];

const SECONDARY_NAV: readonly NavItem[] = [
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    isActive: (pathname) =>
      pathname === "/settings" || pathname.startsWith("/settings/"),
  },
  {
    label: "System checks",
    href: "/checks",
    icon: ShieldCheck,
    isActive: (pathname) =>
      pathname === "/checks" ||
      pathname.startsWith("/checks/") ||
      pathname === "/evals" ||
      pathname.startsWith("/evals/"),
  },
];

function extractShellUser(payload: unknown): ShellUser | null {
  if (typeof payload !== "object" || payload === null) {
    return null;
  }
  if ("user" in payload) {
    return extractShellUser(payload.user);
  }
  if (
    "name" in payload &&
    typeof payload.name === "string" &&
    "email" in payload &&
    typeof payload.email === "string" &&
    "role" in payload &&
    typeof payload.role === "string"
  ) {
    return {
      name: payload.name,
      email: payload.email,
      role: payload.role,
    };
  }
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [user, setUser] = useState<ShellUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState<boolean>(false);
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [authReloadTick, setAuthReloadTick] = useState<number>(0);

  useEffect(() => {
    let activeController = new AbortController();

    const loadAuth = async (signal: AbortSignal) => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const response = await fetchAuthMe(signal);
        if (signal.aborted) {
          return;
        }
        setUser(extractShellUser(response));
        setAuthLoading(false);
      } catch (err: unknown) {
        if (signal.aborted) {
          return;
        }
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setAuthError(
          err instanceof Error ? err.message : "Unable to verify session.",
        );
        setAuthLoading(false);
      }
    };

    void loadAuth(activeController.signal);

    const handleAuthChanged = () => {
      activeController.abort();
      activeController = new AbortController();
      void loadAuth(activeController.signal);
    };

    window.addEventListener("reroute:auth-changed", handleAuthChanged);
    return () => {
      activeController.abort();
      window.removeEventListener("reroute:auth-changed", handleAuthChanged);
    };
  }, [authReloadTick]);

  const handleRetryAuth = useCallback(() => {
    setAuthReloadTick((prev) => prev + 1);
  }, []);

  const handleLogout = useCallback(async () => {
    if (loggingOut) {
      return;
    }
    setLoggingOut(true);
    setAuthError(null);
    try {
      await logoutUser();
      setUser(null);
      window.dispatchEvent(new Event("reroute:auth-changed"));
      router.push("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Could not sign out. Please try again.",
      );
    } finally {
      setLoggingOut(false);
    }
  }, [loggingOut, router]);

  const isIntakeActive = pathname === "/intake" || pathname.startsWith("/intake/");

  return (
    <div className="min-h-screen bg-[#f7f4f8] text-[#1d1c1d] md:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[4px] focus:bg-[#4a154b] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <aside
        aria-label="Primary workspace sidebar"
        className={`hidden shrink-0 flex-col border-r border-[#e6e6e6] bg-white transition-[width] duration-150 md:flex ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#e6e6e6] px-3">
          {collapsed ? (
            <Link
              href="/dashboard"
              aria-label="Reroute overview"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#4a154b] text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
            >
              R
            </Link>
          ) : (
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 rounded-[8px] px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#4a154b] text-sm font-semibold text-white">
                R
              </span>
              <span className="text-base font-semibold tracking-tight text-[#1d1c1d]">
                Reroute
              </span>
            </Link>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className="h-8 w-8 text-[#616061] hover:bg-[#f9f0ff] hover:text-[#4a154b]"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>

        <div className="p-3">
          <Link
            href="/intake"
            aria-label="New recovery case"
            title={collapsed ? "New recovery case" : undefined}
            aria-current={isIntakeActive ? "page" : undefined}
            className={`flex items-center justify-center gap-2 rounded-[8px] bg-[#4a154b] px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3b103c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2 ${
              collapsed ? "h-10 w-10 px-0 mx-auto" : "w-full"
            }`}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed ? <span>New recovery case</span> : null}
          </Link>
        </div>

        <nav
          aria-label="Primary destinations"
          className="flex-1 space-y-6 overflow-y-auto px-3 py-2"
        >
          <ul className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const active = item.isActive(pathname);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2 ${
                      collapsed ? "justify-center px-2" : ""
                    } ${
                      active
                        ? "bg-[#f9f0ff] text-[#4a154b]"
                        : "text-[#454245] hover:bg-[#f7f4f8] hover:text-[#1d1c1d]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!collapsed ? <span>{item.label}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-[#e6e6e6] pt-4">
            {!collapsed ? (
              <p className="mb-2 px-3 text-xs font-medium uppercase tracking-wide text-[#616061]">
                Workspace
              </p>
            ) : null}
            <ul className="space-y-1">
              {SECONDARY_NAV.map((item) => {
                const active = item.isActive(pathname);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2 ${
                        collapsed ? "justify-center px-2" : ""
                      } ${
                        active
                          ? "bg-[#f9f0ff] text-[#4a154b]"
                          : "text-[#454245] hover:bg-[#f7f4f8] hover:text-[#1d1c1d]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!collapsed ? <span>{item.label}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        <div className="border-t border-[#e6e6e6] p-3 space-y-3">
          {authLoading ? (
            <div className="space-y-2" aria-label="Loading workspace session">
              <Skeleton className="h-4 w-28" />
              {!collapsed ? <Skeleton className="h-3 w-36" /> : null}
            </div>
          ) : authError ? (
            <div className="space-y-2 rounded-[12px] border border-[#e6e6e6] bg-[#f7f4f8] p-2.5">
              {!collapsed ? (
                <p className="text-xs text-[#616061]">{authError}</p>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRetryAuth}
                aria-label="Retry checking session"
                className="w-full border-[#e6e6e6] bg-white text-xs text-[#1d1c1d] hover:bg-[#f9f0ff]"
              >
                {collapsed ? "Retry" : "Retry session"}
              </Button>
            </div>
          ) : user ? (
            <div className="space-y-2">
              {!collapsed ? (
                <div className="rounded-[12px] border border-[#e6e6e6] bg-[#f7f4f8] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#4a154b]">
                      Private workspace
                    </span>
                    <Badge
                      variant="secondary"
                      className="bg-[#f9f0ff] text-[#4a154b] border border-[#e6e6e6] text-[11px] capitalize"
                    >
                      {user.role}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-[#1d1c1d]">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-[#616061]">{user.email}</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <Link
                      href="/settings"
                      className="inline-flex flex-1 items-center justify-center rounded-[4px] border border-[#e6e6e6] bg-white px-2 py-1 text-xs font-medium text-[#1d1c1d] hover:bg-[#f9f0ff] hover:text-[#4a154b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
                    >
                      Account settings
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={loggingOut}
                      onClick={() => void handleLogout()}
                      aria-label="Sign out"
                      className="h-7 px-2 text-xs text-[#616061] hover:bg-[#f9f0ff] hover:text-[#4a154b]"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="sr-only">Sign out</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={loggingOut}
                    onClick={() => void handleLogout()}
                    aria-label="Sign out"
                    title={`Sign out (${user.name})`}
                    className="h-9 w-9 text-[#616061] hover:bg-[#f9f0ff] hover:text-[#4a154b]"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {!collapsed ? (
                <div className="rounded-[12px] border border-[#e6e6e6] bg-[#f7f4f8] p-2.5">
                  <p className="text-xs font-medium text-[#616061]">
                    Example workspace
                  </p>
                  <p className="mt-0.5 text-xs text-[#616061]">
                    Sign in to save private cases and approvals.
                  </p>
                  <Link
                    href="/auth"
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#e6e6e6] bg-[#f9f0ff] px-2.5 py-1.5 text-xs font-medium text-[#4a154b] hover:bg-[#f0dcfa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign in</span>
                  </Link>
                </div>
              ) : (
                <Link
                  href="/auth"
                  aria-label="Sign in"
                  title="Sign in"
                  className="mx-auto flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#e6e6e6] bg-[#f9f0ff] text-[#4a154b] hover:bg-[#f0dcfa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          )}

          {!collapsed ? (
            <div className="flex items-center justify-between pt-1">
              <Badge
                variant="outline"
                className="border-[#e6e6e6] bg-white text-[11px] font-normal text-[#616061]"
              >
                Simulated bookings
              </Badge>
            </div>
          ) : null}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-[#e6e6e6] bg-white px-4 md:hidden">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#4a154b] text-xs font-semibold text-white">
              R
            </span>
            <span className="text-sm font-semibold text-[#1d1c1d]">Reroute</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/intake"
              className="inline-flex items-center gap-1 rounded-full bg-[#4a154b] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#3b103c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New case</span>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Open navigation menu"
                  className="h-8 w-8 border-[#e6e6e6] bg-white text-[#1d1c1d] hover:bg-[#f9f0ff] hover:text-[#4a154b]"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 bg-white">
                <DropdownMenuLabel className="text-xs text-[#616061]">
                  {user ? "Private workspace" : "Example workspace"}
                </DropdownMenuLabel>
                {user ? (
                  <div className="px-2 pb-2">
                    <p className="truncate text-sm font-medium text-[#1d1c1d]">
                      {user.name}
                    </p>
                    <p className="truncate text-xs text-[#616061]">
                      {user.email} · {user.role}
                    </p>
                  </div>
                ) : null}
                <DropdownMenuSeparator />

                <DropdownMenuItem asChild>
                  <Link href="/intake" className="font-medium text-[#4a154b]">
                    <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                    New recovery case
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />

                {PRIMARY_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = item.isActive(pathname);
                  return (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={
                          active ? "bg-[#f9f0ff] font-medium text-[#4a154b]" : ""
                        }
                      >
                        <Icon className="mr-2 h-4 w-4" aria-hidden="true" />
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
                <DropdownMenuSeparator />

                {SECONDARY_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = item.isActive(pathname);
                  return (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={
                          active ? "bg-[#f9f0ff] font-medium text-[#4a154b]" : ""
                        }
                      >
                        <Icon className="mr-2 h-4 w-4" aria-hidden="true" />
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
                <DropdownMenuSeparator />

                {authLoading ? (
                  <DropdownMenuItem disabled>Checking session…</DropdownMenuItem>
                ) : user ? (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/settings">
                        <Settings className="mr-2 h-4 w-4" aria-hidden="true" />
                        Account settings
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={loggingOut}
                      onSelect={() => void handleLogout()}
                    >
                      <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                      {loggingOut ? "Signing out…" : "Sign out"}
                    </DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem asChild>
                    <Link href="/auth">
                      <LogIn className="mr-2 h-4 w-4" aria-hidden="true" />
                      Sign in
                    </Link>
                  </DropdownMenuItem>
                )}

                {authError ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={handleRetryAuth}>
                      Retry session check
                    </DropdownMenuItem>
                  </>
                ) : null}

                <DropdownMenuSeparator />
                <div className="px-2 py-1.5">
                  <Badge
                    variant="outline"
                    className="border-[#e6e6e6] text-[11px] font-normal text-[#616061]"
                  >
                    Simulated bookings
                  </Badge>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main id="main-content" className="flex-1">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
