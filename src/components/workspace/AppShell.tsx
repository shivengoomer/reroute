'use client';

import { toast } from 'sonner';
import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertCircle,
  Briefcase,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FlaskConical,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { RerouteMark } from '@/components/RerouteMark';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { logoutUser } from '@/frontend/saas-api';
import { CommandPalette } from './CommandPalette';
import { useWorkspace } from './WorkspaceProvider';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  isActive: (pathname: string) => boolean;
  showPendingBadge?: boolean;
  hasChevron?: boolean;
}

const OPERATIONS_NAV: readonly NavItem[] = [
  {
    label: 'Overview',
    href: '/dashboard',
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === '/dashboard' || pathname.startsWith('/dashboard/'),
  },
  {
    label: 'Cases',
    href: '/cases',
    icon: Briefcase,
    hasChevron: true,
    isActive: (pathname) =>
      pathname === '/cases' ||
      pathname.startsWith('/cases/') ||
      pathname === '/shipments' ||
      pathname.startsWith('/shipments/'),
  },
  {
    label: 'Approvals',
    href: '/approvals',
    icon: CheckSquare,
    showPendingBadge: true,
    isActive: (pathname) => pathname === '/approvals' || pathname.startsWith('/approvals/'),
  },
  {
    label: 'History',
    href: '/history',
    icon: History,
    isActive: (pathname) => ['/history', '/runs', '/activity'].some((route) => pathname === route || pathname.startsWith(route + '/')),
  },
];

const RECOVERY_NAV: readonly NavItem[] = [
  {
    label: 'Start a case',
    href: '/intake',
    icon: Plus,
    isActive: (pathname) => pathname === '/intake' || pathname.startsWith('/intake/'),
  },
  {
    label: 'Evaluations',
    href: '/evals',
    icon: FlaskConical,
    isActive: (pathname) => pathname === '/evals' || pathname.startsWith('/evals/'),
  },
];

const WORKSPACE_NAV: readonly NavItem[] = [
  {
    label: 'Settings',
    href: '/settings',
    icon: Settings,
    isActive: (pathname) => pathname === '/settings' || pathname.startsWith('/settings/'),
  },
  {
    label: 'System checks',
    href: '/checks',
    icon: SlidersHorizontal,
    isActive: (pathname) => pathname === '/checks' || pathname.startsWith('/checks/'),
  },
];

function formatErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  if (typeof err === 'string' && err.trim().length > 0) {
    return err;
  }
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const maybeMessage = err.message;
    if (typeof maybeMessage === 'string' && maybeMessage.trim().length > 0) {
      return maybeMessage;
    }
  }
  return fallback;
}

function getInitials(name: string | undefined, email: string | undefined): string {
  const source = (name || email || '').trim();
  if (!source) {
    return 'U';
  }
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getSectionLabel(pathname: string): string {
  const allItems = [...OPERATIONS_NAV, ...RECOVERY_NAV, ...WORKSPACE_NAV];
  const match = allItems.find((item) => item.isActive(pathname));
  if (match) {
    return match.label;
  }
  return 'Workspace';
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/dashboard';
  const router = useRouter();
  const { data, user, loading, error, reload, pendingApprovalCount, canMutate } = useWorkspace();

  const [collapsed, setCollapsed] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [navFilter, setNavFilter] = React.useState('');
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);
  const [logoutError, setLogoutError] = React.useState<string | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setCollapsed(false);
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const workspaceName =
    data &&
    typeof data === 'object' &&
    'settings' in data &&
    data.settings &&
    typeof data.settings === 'object' &&
    'workspaceName' in data.settings &&
    typeof data.settings.workspaceName === 'string'
      ? data.settings.workspaceName.trim()
      : '';

  const hasError = Boolean(error);
  const hasAuthenticatedUser = Boolean(user && !hasError);
  const sectionLabel = getSectionLabel(pathname);
  const initials = user ? getInitials(user.name, user.email) : '';

  const normalizedFilter = navFilter.trim().toLowerCase();
  const filterItems = (items: readonly NavItem[]) =>
    normalizedFilter
      ? items.filter((item) => item.label.toLowerCase().includes(normalizedFilter))
      : items;

  async function leaveWalkthrough() {
    try {
      const response = await fetch('/api/auth/demo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'leave' }),
      });
      if (!response.ok) throw new Error('Could not exit the walkthrough.');
      const result: { next: string } = await response.json();
      window.location.assign(result.next === '/dashboard' ? '/dashboard' : '/login');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not exit the walkthrough.');
    }
  }

  async function handleLogout() {
    if (isLoggingOut) return;
    setLogoutError(null);
    setIsLoggingOut(true);
    try {
      await logoutUser();
      toast.success("Signed out.");
      window.dispatchEvent(new Event('reroute:auth-changed'));
      router.replace('/login');
      router.refresh();
    } catch (err: unknown) {
      const message = formatErrorMessage(err, 'Unable to sign out. Please try again.');
      setLogoutError(message);
      toast.error(message);
    } finally {
      setIsLoggingOut(false);
    }
  }

  function renderNavLink(item: NavItem) {
    const Icon = item.icon;
    const active = item.isActive(pathname);
    const showBadge = Boolean(item.showPendingBadge && pendingApprovalCount > 0);

    const linkContent = (
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        aria-label={collapsed ? item.label : undefined}
        className={`group flex items-center rounded-[9px] text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2 ${
          collapsed ? 'mx-auto h-9 w-9 justify-center' : 'h-8 justify-between px-2.5'
        } ${
          active
            ? 'clay-pill-light font-medium text-[#111111]'
            : 'text-[#444444] hover:bg-[#F7F5F2] hover:text-[#111111]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              active ? 'text-[#111111]' : 'text-[#555555] group-hover:text-[#111111]'
            }`}
            aria-hidden={true}
          />
          {!collapsed && <span className="truncate">{item.label}</span>}
          {collapsed && <span className="sr-only">{item.label}</span>}
        </span>

        {!collapsed && showBadge && (
          <span className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#111111] px-1.5 py-0.5 font-mono text-[12px] font-medium leading-none text-white">
            {pendingApprovalCount}
          </span>
        )}
        {!collapsed && !showBadge && item.hasChevron && (
          <ChevronRight
            className="h-3.5 w-3.5 shrink-0 text-[#555555] opacity-70 transition-transform group-hover:translate-x-0.5"
            aria-hidden={true}
          />
        )}
        {collapsed && showBadge && (
          <span className="sr-only"> ({pendingApprovalCount} pending)</span>
        )}
      </Link>
    );

    if (!collapsed) {
      return <div key={item.href}>{linkContent}</div>;
    }

    return (
      <Tooltip key={item.href}>
        <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
        <TooltipContent side="right" className="text-xs">
          <span>{item.label}</span>
          {showBadge ? <span className="ml-1.5 font-medium">({pendingApprovalCount})</span> : null}
        </TooltipContent>
      </Tooltip>
    );
  }

  const filteredOps = filterItems(OPERATIONS_NAV);
  const filteredRecovery = filterItems(RECOVERY_NAV);
  const filteredWorkspace = filterItems(WORKSPACE_NAV);

  return (
    <TooltipProvider delayDuration={150}>
      <div className={`reroute-workspace flex min-h-screen flex-col bg-[#F7F5F2] text-[#111111] md:flex-row ${pathname === "/dashboard" || pathname === "/intake" ? "workspace-paper" : ""}`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#111111] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
        >
          Skip to main content
        </a>

        {/* Discovery-style Collapsible Desktop Sidebar */}
        <aside
          aria-label="Workspace navigation"
          className={`hidden transition-[width] duration-200 md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:flex-col md:border-r md:border-black/[0.08] md:bg-white ${
            collapsed ? 'md:w-[68px]' : 'md:w-[248px]'
          }`}
        >
          {/* Top Brand + Collapse Square Button */}
          <div
            className={`flex items-center justify-between px-3.5 pt-3.5 pb-2.5 ${
              collapsed ? 'flex-col gap-2.5 px-2' : 'gap-2'
            }`}
          >
            <Link
              href="/"
              aria-label="Reroute public home"
              className="inline-flex min-w-0 items-center gap-2.5 rounded-[8px] text-[15px] font-semibold tracking-tight text-[#111111] hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
            >
              <RerouteMark />
              {!collapsed && <span className="truncate">Reroute</span>}
            </Link>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setCollapsed((prev) => !prev)}
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-expanded={!collapsed}
                  className="h-7 w-7 shrink-0 rounded-[8px] border-black/[0.08] bg-white text-[#555555] hover:bg-[#F7F5F2] hover:text-[#111111]"
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden={true} />
                  ) : (
                    <PanelLeftClose className="h-3.5 w-3.5" aria-hidden={true} />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                {collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              </TooltipContent>
            </Tooltip>
          </div>

          {/* Search Pill + Quick-Mode Strip */}
          {!collapsed && (
            <div className="space-y-2.5 px-3.5 pb-3">
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#555555]"
                  aria-hidden={true}
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={navFilter}
                  onChange={(e) => setNavFilter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && navFilter.trim()) {
                      router.push(`/cases?q=${encodeURIComponent(navFilter.trim())}`);
                    }
                  }}
                  placeholder="Search menu or cases..."
                  aria-label="Search sidebar menu or cases"
                  className="clay-inset h-8 w-full rounded-[11px] border border-black/[0.06] bg-[#F7F5F2] pl-8 pr-7 text-[12px] text-[#111111] placeholder:text-[#555555] focus:border-black/20 focus:bg-white focus:outline-none"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2 rounded-[4px] border border-black/[0.08] bg-white px-1 font-mono text-[12px] leading-[16px] text-[#555555]"
                >
                  /
                </span>
              </div>

              <div className="flex items-center justify-between gap-1 rounded-[10px] bg-[#F7F5F2] p-1">
                <Link
                  href="/dashboard"
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[7px] px-2 py-1 text-[12px] font-medium transition-colors ${
                    pathname === '/dashboard'
                      ? 'bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#555555] hover:text-[#111111]'
                  }`}
                >
                  <LayoutDashboard className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Overview</span>
                </Link>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href="/history"
                      aria-label="Run History"
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors ${
                        pathname.startsWith('/history')
                          ? 'bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                          : 'text-[#555555] hover:bg-white/70 hover:text-[#111111]'
                      }`}
                    >
                      <History className="h-3.5 w-3.5" aria-hidden={true} />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">
                    History
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href="/approvals"
                      aria-label="Pending Approvals"
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors ${
                        pathname.startsWith('/approvals')
                          ? 'bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                          : 'text-[#555555] hover:bg-white/70 hover:text-[#111111]'
                      }`}
                    >
                      <CheckSquare className="h-3.5 w-3.5" aria-hidden={true} />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">
                    Approvals
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          )}

          {/* Grouped Navigation Lists */}
          <nav
            aria-label="Primary"
            className="flex-1 space-y-4 overflow-y-auto px-3 py-1"
          >
            {filteredOps.length > 0 && (
              <div className="space-y-0.5">
                {!collapsed && (
                  <p className="px-2.5 pb-1 font-mono text-[12px] font-medium tracking-[0.04em] text-[#555555]">
                    OPERATIONS
                  </p>
                )}
                {filteredOps.map((item) => renderNavLink(item))}
              </div>
            )}

            {filteredRecovery.length > 0 && (
              <div className="space-y-0.5">
                {!collapsed && (
                  <p className="px-2.5 pb-1 font-mono text-[12px] font-medium tracking-[0.04em] text-[#555555]">
                    RECOVERY &amp; TOOLS
                  </p>
                )}
                {filteredRecovery.map((item) => renderNavLink(item))}
              </div>
            )}

            {filteredWorkspace.length > 0 && (
              <div className="space-y-0.5">
                {!collapsed && (
                  <p className="px-2.5 pb-1 font-mono text-[12px] font-medium tracking-[0.04em] text-[#555555]">
                    WORKSPACE
                  </p>
                )}
                {filteredWorkspace.map((item) => renderNavLink(item))}
              </div>
            )}
          </nav>

          {/* Bottom Pinned Utility Cards */}
          <div className="mt-auto space-y-2 border-t border-black/[0.06] px-3 py-3">
            {hasAuthenticatedUser && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    aria-label={`Account menu for ${user.name}`}
                    className={`flex w-full items-center rounded-[12px] border border-black/[0.08] bg-white text-left transition-colors hover:bg-[#F7F5F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] disabled:opacity-60 ${
                      collapsed ? 'justify-center p-1.5' : 'justify-between gap-2 px-2.5 py-2'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden={true}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[12px] font-medium text-white"
                      >
                        {initials}
                      </span>
                      {!collapsed && (
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-medium text-[#111111]">
                            {user.name}
                          </span>
                          <span className="block truncate text-[12px] text-[#555555]">
                            {workspaceName || user.email}
                          </span>
                        </span>
                      )}
                    </span>
                    {!collapsed && (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#555555]" aria-hidden={true} />
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" className="w-56 border-black/[0.08] bg-white">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-0.5">
                      <p className="truncate text-sm font-medium text-[#111111]">{user.name}</p>
                      <p className="truncate text-xs text-[#555555]">{user.email}</p>
                      {user.role && (
                        <p className="text-xs capitalize text-[#555555]">{user.role}</p>
                      )}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/settings" className="cursor-pointer">
                      <Settings className="mr-2 h-4 w-4 text-[#555555]" aria-hidden={true} />
                      Settings
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={isLoggingOut}
                    onSelect={(event) => {
                      event.preventDefault();
                      void handleLogout();
                    }}
                    className="cursor-pointer text-[#9F1D22] focus:text-[#9F1D22]"
                  >
                    <LogOut className="mr-2 h-4 w-4" aria-hidden={true} />
                    {isLoggingOut ? 'Signing out...' : 'Sign out'}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}

            {!collapsed && (
              <div className="flex items-center justify-between px-1 pt-0.5 text-[12px] text-[#555555]">
                <Link href="/api/health" className="hover:text-[#111111]">
                  API Health -&gt;
                </Link>
                <Link href="/dashboard" className="hover:text-[#111111]">
                  Overview
                </Link>
              </div>
            )}
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Header Strip */}
          <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/95 backdrop-blur-sm">
            <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-8 lg:px-10">
              <div className="flex min-w-0 items-center gap-3">
                <Link
                  href="/"
                  aria-label="Reroute public home"
                  className="inline-flex shrink-0 items-center gap-2 rounded-[6px] text-sm font-semibold text-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] md:hidden"
                >
                  <RerouteMark />
                  <span>Reroute</span>
                </Link>
                <span className="hidden truncate text-sm font-medium text-[#111111] md:inline">
                  {sectionLabel}
                </span>
                {hasAuthenticatedUser && workspaceName && (
                  <span className="hidden truncate border-l border-black/[0.08] pl-3 text-xs text-[#555555] sm:inline md:hidden">
                    {workspaceName}
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCommandOpen(true)}
                  className="hidden h-8 items-center gap-2 px-3 text-xs text-[#555555] sm:inline-flex"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Quick jump</span>
                  <kbd className="rounded bg-[#F0EDE8] px-1.5 py-0.5 font-mono text-[11px] text-[#111111]">
                    ⌘K
                  </kbd>
                </Button>
                {canMutate && (
                  <Button
                    asChild
                    size="sm"
                    className="h-11 rounded-full bg-[#25231f] px-3 text-xs font-medium whitespace-nowrap text-white hover:bg-black sm:px-3.5 md:h-8"
                  >
                    <Link href="/intake">
                      <Plus className="size-3.5 shrink-0" aria-hidden={true} />
                      New case
                    </Link>
                  </Button>
                )}

                <Sheet>
                  <SheetTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      aria-label="Open workspace navigation"
                      className="size-11 border-black/10 bg-white p-0 text-[#181419] md:hidden"
                    >
                      <Menu className="size-5" aria-hidden="true" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent
                    side="right"
                    showCloseButton={false}
                    className="h-dvh w-[min(100vw,24rem)] max-w-none gap-0 overflow-y-auto overscroll-contain border-l border-white/10 bg-[#211722] px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#fcf6fc] data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right motion-reduce:animate-none md:hidden"
                  >
                    <div className="flex items-center justify-between gap-4 border-b border-white/15 pb-4">
                      <div className="min-w-0">
                        <SheetTitle className="flex items-center gap-2 text-[17px] text-[#fcf6fc]"><RerouteMark /> Reroute</SheetTitle>
                        <SheetDescription className="truncate text-xs text-[#cdbdce]">
                          {workspaceName || 'Workspace navigation'}
                        </SheetDescription>
                      </div>
                      <SheetClose asChild>
                        <button type="button" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-white/10 px-3 text-sm hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f1c9ed]">
                          <X className="size-4" aria-hidden="true" /> Close
                        </button>
                      </SheetClose>
                    </div>

                    <nav aria-label="Workspace navigation" className="mt-3">
                      {OPERATIONS_NAV.map((item) => {
                        const Icon = item.icon;
                        const active = item.isActive(pathname);
                        return (
                          <SheetClose key={item.href} asChild>
                            <Link
                              href={item.href}
                              aria-current={active ? 'page' : undefined}
                              className={`flex min-h-14 items-center gap-3 border-b border-white/15 px-2 text-[21px] font-medium tracking-tight outline-offset-[-2px] hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#f1c9ed] ${active ? 'bg-[#674566]/40 text-[#ffdcf6]' : 'text-[#fcf6fc]'}`}
                            >
                              <Icon className="size-4 shrink-0 text-[#d7b8d5]" aria-hidden={true} />
                              <span className="flex-1">{item.href === '/cases' ? 'Recovery cases' : item.label}</span>
                              {item.showPendingBadge && pendingApprovalCount > 0 && (
                                <span className="rounded-full bg-[#f1c9ed] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#211722]">
                                  {pendingApprovalCount}<span className="sr-only"> pending</span>
                                </span>
                              )}
                              <ChevronRight className="size-4 shrink-0 text-[#cdbdce]" aria-hidden="true" />
                            </Link>
                          </SheetClose>
                        );
                      })}
                    </nav>

                    <nav aria-label="Workspace tools" className="mt-5">
                      <p className="mb-1 px-2 text-xs font-medium text-[#cdbdce]">Workspace tools</p>
                      {[...RECOVERY_NAV, ...WORKSPACE_NAV].filter((item) => canMutate || item.href !== '/intake').map((item) => {
                        const Icon = item.icon;
                        const active = item.isActive(pathname);
                        return (
                          <SheetClose key={item.href} asChild>
                            <Link
                              href={item.href}
                              aria-current={active ? 'page' : undefined}
                              className={`flex min-h-11 items-center gap-3 rounded px-2 text-sm outline-offset-[-2px] hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#f1c9ed] ${active ? 'bg-[#674566]/40 text-[#ffdcf6]' : 'text-[#f2e7f1]'}`}
                            >
                              <Icon className="size-4 shrink-0 text-[#d7b8d5]" aria-hidden={true} />
                              {item.label}
                            </Link>
                          </SheetClose>
                        );
                      })}
                    </nav>

                    {hasAuthenticatedUser && user && (
                      <div className="mt-auto pt-5">
                        <div className="flex items-center justify-between gap-2 border-t border-white/15 pt-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{user.name}</p>
                            <p className="text-xs capitalize text-[#cdbdce]">{user.role}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleLogout()}
                            disabled={isLoggingOut}
                            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2 text-sm hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#f1c9ed] disabled:opacity-60"
                          >
                            <LogOut className="size-4" aria-hidden="true" />
                            {isLoggingOut ? 'Signing out…' : 'Sign out'}
                          </button>
                        </div>
                        {logoutError && <p role="alert" className="mt-2 text-sm text-[#ffd0cb]">{logoutError}</p>}
                      </div>
                    )}
                  </SheetContent>
                </Sheet>
              </div>
            </div>
          </header>

          {/* Logout Error Banner */}
          {logoutError && (
            <div
              role="alert"
              className="mx-auto mt-4 w-full max-w-[1400px] px-6 sm:px-8 lg:px-10"
            >
              <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E5484D]/30 bg-[#E5484D]/[0.06] px-4 py-2.5 text-sm text-[#9F1D22]">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden={true} />
                  <span>{logoutError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLogoutError(null)}
                  className="text-xs font-medium underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {user?.workspaceId.startsWith('walkthrough-') && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-[#f3f7ed] px-5 py-2 text-sm">
              <span>Walkthrough · signed in as demo {user.role}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void leaveWalkthrough()}>Exit walkthrough</Button>
            </div>
          )}

          {/* Main Content Area */}
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            <div className="mx-auto w-full max-w-[1400px] px-6 py-6 sm:px-8 lg:px-10 lg:py-8">
              {hasError ? (
                <section
                  role="alert"
                  aria-labelledby="workspace-error-title"
                  className="mx-auto max-w-lg rounded-2xl border border-black/[0.08] bg-white p-6"
                >
                  <div className="flex items-start gap-3">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#9F1D22]" aria-hidden={true} />
                    <div className="space-y-3">
                      <div>
                        <h1 id="workspace-error-title" className="text-base font-semibold text-[#111111]">
                          Workspace session unavailable
                        </h1>
                        <p className="mt-1 text-sm text-[#555555]">
                          {formatErrorMessage(
                            error,
                            'Your session may have expired or the workspace could not be loaded.'
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void reload()}
                          className="border-black/[0.08] bg-white text-[#111111] hover:bg-[#F7F5F2]"
                        >
                          <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden={true} />
                          Retry
                        </Button>
                        <Button
                          asChild
                          size="sm"
                          className="rounded-full bg-[#111111] text-white hover:bg-black"
                        >
                          <Link href="/login">Sign in again</Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                </section>
              ) : loading && !hasAuthenticatedUser ? (
                <div aria-busy="true" aria-live="polite" className="space-y-4">
                  <div className="h-7 w-48 rounded-[6px] bg-[#EAE6DF]" />
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="h-28 rounded-2xl border border-black/[0.08] bg-white" />
                    <div className="h-28 rounded-2xl border border-black/[0.08] bg-white" />
                    <div className="h-28 rounded-2xl border border-black/[0.08] bg-white" />
                  </div>
                  <p className="text-sm text-[#555555]">Loading workspace...</p>
                </div>
              ) : hasAuthenticatedUser ? (
                children
              ) : (
                <section className="mx-auto max-w-lg rounded-2xl border border-black/[0.08] bg-white p-6">
                  <h1 className="text-base font-semibold text-[#111111]">Sign in required</h1>
                  <p className="mt-1 text-sm text-[#555555]">
                    Sign in with an active workspace account to view protected recovery records.
                  </p>
                  <div className="mt-4">
                    <Button asChild size="sm" className="rounded-full bg-[#111111] text-white hover:bg-black">
                      <Link href="/login">Go to sign in</Link>
                    </Button>
                  </div>
                </section>
              )}
            </div>
          </main>
        </div>
      </div>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </TooltipProvider>
  );
}
