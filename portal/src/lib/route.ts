import { useCallback, useEffect, useState } from "react";

export type Route = "home" | "spread" | "creator" | "market" | "swap";

export function routeFromPath(pathname: string): Route {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/spread") return "spread";
  if (clean === "/token-creator") return "creator";
  if (clean === "/market-maker") return "market";
  if (clean === "/swap") return "swap";
  return "home";
}

export const PATH: Record<Route, string> = { home: "/", spread: "/spread", creator: "/token-creator", market: "/market-maker", swap: "/swap" };

/** Minimal client-side router: three pages, no dependency. Works with the SPA fallback of the host. */
export function useRoute(): { route: Route; navigate: (path: string) => void } {
  const [route, setRoute] = useState<Route>(() => routeFromPath(window.location.pathname));

  useEffect(() => {
    const onPop = () => setRoute(routeFromPath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    const url = new URL(path, window.location.origin);
    if (url.pathname + url.search !== window.location.pathname + window.location.search) window.history.pushState({}, "", path);
    setRoute(routeFromPath(url.pathname));
    window.scrollTo?.({ top: 0 });
  }, []);

  return { route, navigate };
}
