/** The Orion constellation: the three belt stars are the three dots of the ORION logo. */
export interface ConstellationStar {
  id: string;
  name: string;
  x: number;
  y: number;
  r: number;
  color: string;
  label: "left" | "right";
}

export const ORION_STARS: ConstellationStar[] = [
  { id: "meissa", name: "Meissa", x: 205, y: 46, r: 3.2, color: "#cfe0ff", label: "right" },
  { id: "betelgeuse", name: "Betelgeuse", x: 108, y: 112, r: 7, color: "#ffb36b", label: "left" },
  { id: "bellatrix", name: "Bellatrix", x: 300, y: 126, r: 5, color: "#bcd4ff", label: "right" },
  { id: "alnitak", name: "Alnitak", x: 160, y: 250, r: 4.6, color: "#ffffff", label: "left" },
  { id: "alnilam", name: "Alnilam", x: 208, y: 240, r: 5, color: "#ffffff", label: "right" },
  { id: "mintaka", name: "Mintaka", x: 256, y: 230, r: 4.2, color: "#ffffff", label: "right" },
  { id: "saiph", name: "Saiph", x: 128, y: 386, r: 4.4, color: "#cfe0ff", label: "left" },
  { id: "rigel", name: "Rigel", x: 316, y: 400, r: 6.6, color: "#9ec5ff", label: "right" },
];

export const ORION_LINES: [string, string][] = [
  ["meissa", "betelgeuse"],
  ["meissa", "bellatrix"],
  ["betelgeuse", "alnitak"],
  ["bellatrix", "mintaka"],
  ["alnitak", "alnilam"],
  ["alnilam", "mintaka"],
  ["alnitak", "saiph"],
  ["mintaka", "rigel"],
];

export function OrionConstellation() {
  const byId = Object.fromEntries(ORION_STARS.map((s) => [s.id, s]));
  return (
    <svg className="constellation" viewBox="0 0 420 450" role="img" aria-label="The constellation Orion">
      <defs>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#fff" stopOpacity=".9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="c-lines">
        {ORION_LINES.map(([a, b], i) => (
          <line key={a + b} x1={byId[a].x} y1={byId[a].y} x2={byId[b].x} y2={byId[b].y} style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </g>
      {ORION_STARS.map((s, i) => (
        <g key={s.id} className="c-star" style={{ animationDelay: `${(i % 4) * 0.7}s` }}>
          <circle cx={s.x} cy={s.y} r={s.r * 4.2} fill={s.color} opacity=".16" />
          <circle cx={s.x} cy={s.y} r={s.r} fill={s.color} />
          <text x={s.label === "left" ? s.x - s.r - 10 : s.x + s.r + 10} y={s.y + 4} textAnchor={s.label === "left" ? "end" : "start"}>
            {s.name}
          </text>
        </g>
      ))}
    </svg>
  );
}
