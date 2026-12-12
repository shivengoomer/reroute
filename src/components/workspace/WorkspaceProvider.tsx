'use client';

import { hasWorkspacePermission } from "@/lib/workspace-permissions";
import * as React from 'react';
import { fetchWorkspace } from '@/frontend/saas-api';
import type { AppUser, WorkspaceData } from '@/lib/saas-contracts';

interface WorkspaceContextValue {
  data: WorkspaceData | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  user: AppUser | null;
  mode: 'demo' | 'workspace';
  storageConfigured: boolean;
  isDemo: boolean;
  isViewer: boolean;
  canMutate: boolean;
  pendingApprovalCount: number;
  reload: () => Promise<WorkspaceData | null>;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = React.useState<WorkspaceData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const inFlightRef = React.useRef<AbortController | null>(null);

  const load = React.useCallback(async (isInitial = false): Promise<WorkspaceData | null> => {
    inFlightRef.current?.abort();
    const controller = new AbortController();
    inFlightRef.current = controller;

    if (isInitial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);

    try {
      const next = await fetchWorkspace(controller.signal);
      if (controller.signal.aborted) return null;
      setData(next);
      return next;
    } catch (err) {
      if (controller.signal.aborted) return null;
      const message =
        err instanceof Error ? err.message : 'Unable to load workspace data.';
      setError(message);
      return null;
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
      if (inFlightRef.current === controller) {
        inFlightRef.current = null;
      }
    }
  }, []);

  const reload = React.useCallback(() => load(false), [load]);

  React.useEffect(() => {
    const controller = new AbortController();
    inFlightRef.current = controller;

    void fetchWorkspace(controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        setData(next);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load workspace data.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
        if (inFlightRef.current === controller) {
          inFlightRef.current = null;
        }
      });

    const onRefresh = () => {
      void load(false);
    };
    window.addEventListener('reroute:auth-changed', onRefresh);
    window.addEventListener('reroute:workspace-changed', onRefresh);
    return () => {
      controller.abort();
      inFlightRef.current?.abort();
      window.removeEventListener('reroute:auth-changed', onRefresh);
      window.removeEventListener('reroute:workspace-changed', onRefresh);
    };
  }, [load]);

  const user = data?.user ?? null;
  const mode = data?.mode ?? 'demo';
  const storageConfigured = data?.storageConfigured ?? false;
  const isDemo = mode === 'demo' || user === null;
  const isViewer = user?.role === 'viewer';
  const canMutate = !isDemo && hasWorkspacePermission(user?.role, "write");

  const pendingApprovalCount = React.useMemo(() => {
    if (!data) return 0;
    return data.pendingApprovalCount ?? data.runs.filter(
      (run) => run.mode === 'live' && run.status === 'awaiting_approval',
    ).length;
  }, [data]);

  const value = React.useMemo<WorkspaceContextValue>(
    () => ({
      data,
      loading,
      refreshing,
      error,
      user,
      mode,
      storageConfigured,
      isDemo,
      isViewer,
      canMutate,
      pendingApprovalCount,
      reload,
    }),
    [
      data,
      loading,
      refreshing,
      error,
      user,
      mode,
      storageConfigured,
      isDemo,
      isViewer,
      canMutate,
      pendingApprovalCount,
      reload,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = React.useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider.');
  }
  return ctx;
}
