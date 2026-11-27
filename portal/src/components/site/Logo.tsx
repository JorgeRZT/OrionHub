/** ORION mark: a ring with the three belt stars. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="ORION" className="logo-mark">
      <defs>
        <linearGradient id="orion-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5cff8f" />
          <stop offset="1" stopColor="#8b7bff" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="26" fill="none" stroke="url(#orion-g)" strokeWidth="6" />
      <circle cx="21" cy="40" r="4.5" fill="#f2f4fa" />
      <circle cx="32" cy="32" r="4.5" fill="#f2f4fa" />
      <circle cx="43" cy="24" r="4.5" fill="#f2f4fa" />
    </svg>
  );
}
