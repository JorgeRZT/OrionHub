import { useCallback, useEffect, useState } from "react";

export type Route = "home" | "spread" | "creator";

export function routeFromPath(pathname: string): Route {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/spread") return "spread";
  if (clean === "/token-creator") return "creator";
  return "home";
}

export const PATH: Record<Route, string> = { home: "/", spread: "/spread", creator: "/token-creator" };

/** Minimal client-side router: three pages, no dependency. Works with the SPA fallback of the host. */
export function useRoute(): { route: Route; navigate: (path: string) => void } {
  const [route, setRoute] = useState<Route>(() => routeFromPath(window.location.pathname));

  useEffect(() => {
    const onPop = () => setRoute(routeFromPath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname) window.history.pushState({}, "", path);
    setRoute(routeFromPath(path));
    window.scrollTo?.({ top: 0 });
  }, []);

  return { route, navigate };
}
