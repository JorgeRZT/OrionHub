import { useMemo } from "react";

/** Small deterministic PRNG so the sky is identical on every render. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COLORS = ["#ffffff", "#ffffff", "#ffffff", "#cfe0ff", "#ffe9c7", "#c9b8ff"];

export interface StarLayerSpec {
  size: number;
  count: number;
  minR: number;
  maxR: number;
  seed: number;
}

/** One repeating tile of stars as an SVG data URI (allowed by `img-src data:`). */
export function starTile({ size, count, minR, maxR, seed }: StarLayerSpec): string {
  const rnd = mulberry32(seed);
  let circles = "";
  for (let i = 0; i < count; i++) {
    const x = (rnd() * size).toFixed(1);
    const y = (rnd() * size).toFixed(1);
    const r = (minR + rnd() * (maxR - minR)).toFixed(2);
    const o = (0.45 + rnd() * 0.55).toFixed(2);
    const c = COLORS[Math.floor(rnd() * COLORS.length)];
    circles += `<circle cx='${x}' cy='${y}' r='${r}' fill='${c}' fill-opacity='${o}'/>`;
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${circles}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export const STAR_LAYERS: { cls: string; spec: StarLayerSpec }[] = [
  { cls: "s1", spec: { size: 520, count: 70, minR: 0.4, maxR: 0.9, seed: 11 } },
  { cls: "s2", spec: { size: 840, count: 46, minR: 0.6, maxR: 1.3, seed: 29 } },
  { cls: "s3", spec: { size: 1260, count: 22, minR: 1.0, maxR: 1.9, seed: 47 } },
];

/** Fixed, decorative night sky behind the whole page. */
export function StarField() {
  const layers = useMemo(() => STAR_LAYERS.map((l) => ({ cls: l.cls, image: starTile(l.spec) })), []);
  return (
    <div className="space" aria-hidden="true" data-testid="starfield">
      <div className="nebula n1" />
      <div className="nebula n2" />
      <div className="nebula n3" />
      {layers.map((l) => (
        <div key={l.cls} className={`stars ${l.cls}`} style={{ backgroundImage: l.image }} />
      ))}
      <i className="shoot sh1" />
      <i className="shoot sh2" />
      <i className="shoot sh3" />
    </div>
  );
}
