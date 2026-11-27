const PATHS: Record<string, string[]> = {
  search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "M21 21l-4.6-4.6"],
  lock: ["M5 11h14v9H5z", "M8 11V8a4 4 0 0 1 8 0v3"],
  chart: ["M5 20v-7", "M12 20V5", "M19 20V9"],
  people: ["M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5", "M16 5.3a3 3 0 0 1 0 5.4", "M18 14.8c1.8.6 3 2.2 3 4.2"],
  tool: ["M3 8h18v12H3z", "M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2", "M3 13h18"],
  layers: ["M12 3l9 5-9 5-9-5 9-5z", "M3 13l9 5 9-5"],
};

/** Monochrome stroke icon in a rounded badge, so every card looks the same on every OS. */
export function Icon({ name }: { name: string }) {
  return (
    <span className="icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {(PATHS[name] ?? []).map((d) => <path key={d} d={d} />)}
      </svg>
    </span>
  );
}
