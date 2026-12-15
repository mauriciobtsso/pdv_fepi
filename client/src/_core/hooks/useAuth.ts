import { trpc } from "@/lib/trpc";
import { TRPCClientError } from "@trpc/client";
import { useCallback, useEffect, useMemo } from "react";

type UseAuthOptions = {
  redirectOnUnauthenticated?: boolean;
  redirectPath?: string;
};

export function useAuth(options?: UseAuthOptions) {
  // Login is started via startLogin() in the effect below, only when we actually
  // navigate — never during render. startLogin() mints a one-time nonce + writes
  // the state cookie, so calling it per render would overwrite the cookie and
  // desync it from an in-flight login's `state`.
  const { redirectOnUnauthenticated = false, redirectPath } = options ?? {};
  const utils = trpc.useUtils();

  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      utils.auth.me.setData(undefined, null);
    },
  });
  const heartbeatMutation = trpc.auth.heartbeat.useMutation();

  useEffect(() => {
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("fepi-auth") : null;
    const notifyLogout = () => {
      utils.auth.me.setData(undefined, null);
      if (window.location.pathname !== "/login") window.location.assign("/login");
    };
    channel?.addEventListener("message", event => { if (event.data?.type === "logout") notifyLogout(); });
    const onStorage = (event: StorageEvent) => { if (event.key === "fepi-auth-event" && event.newValue) notifyLogout(); };
    window.addEventListener("storage", onStorage);
    return () => { channel?.close(); window.removeEventListener("storage", onStorage); };
  }, [utils]);

  useEffect(() => {
    if (!meQuery.data) return;
    const timer = window.setInterval(async () => {
      try {
        const result = await heartbeatMutation.mutateAsync();
        if (!result.alive) window.location.assign("/login");
      } catch { window.location.assign("/login"); }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [meQuery.data, heartbeatMutation]);

  const logout = useCallback(async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch (error: unknown) {
      if (
        error instanceof TRPCClientError &&
        error.data?.code === "UNAUTHORIZED"
      ) {
        return;
      }
      throw error;
    } finally {
      // Clear the Preview auto-login token mirrored into sessionStorage, so
      // header-based sessions (Safari ITP / WebView) are logged out too. The
      // backend cookie is cleared by the logout mutation.
      try {
        sessionStorage.removeItem("manus-cookie");
      } catch {}
      try {
        const event = JSON.stringify({ type: "logout", at: Date.now() });
        localStorage.setItem("fepi-auth-event", event);
        localStorage.removeItem("fepi-auth-event");
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel("fepi-auth");
          channel.postMessage({ type: "logout" });
          channel.close();
        }
      } catch {}
      utils.auth.me.setData(undefined, null);
      await utils.auth.me.invalidate();
    }
  }, [logoutMutation, utils]);

  const state = useMemo(() => {
    localStorage.setItem(
      "manus-runtime-user-info",
      JSON.stringify(meQuery.data)
    );
    return {
      user: meQuery.data ?? null,
      loading: meQuery.isLoading || logoutMutation.isPending,
      error: meQuery.error ?? logoutMutation.error ?? null,
      isAuthenticated: Boolean(meQuery.data),
    };
  }, [
    meQuery.data,
    meQuery.error,
    meQuery.isLoading,
    logoutMutation.error,
    logoutMutation.isPending,
  ]);

  return {
    ...state,
    refresh: () => meQuery.refetch(),
    logout,
  };
}
