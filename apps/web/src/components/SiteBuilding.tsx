// The progress building (spec 094): a two-level house drawn in isometric projection. Each element
// of the work is a share from 0 to 1: solid for what is done, dashed for what remains, hatched for
// the element running late. Pure SVG computed once per render; no state, no animation needed.
import { useId, useMemo } from 'react';

export type BuildingPart = 'studies' | 'foundations' | 'ground' | 'upper' | 'gable' | 'roof' | 'joinery';
export type BuildingShares = Partial<Record<BuildingPart, number>>;

/** Building order and the weight of each part in the overall progress. */
const WEIGHTS: [BuildingPart, number][] = [['foundations', 0.15], ['ground', 0.25], ['upper', 0.25], ['gable', 0.05], ['roof', 0.15], ['joinery', 0.15]];

/** Turns an overall progress (0–100) into the share of each part, filled in building order. */
export function sharesFromProgress(pct: number): { shares: BuildingShares; current: BuildingPart | null } {
  let rest = Math.max(0, Math.min(100, pct)) / 100;
  const shares: BuildingShares = { studies: 1 };
  let current: BuildingPart | null = null;
  for (const [part, weight] of WEIGHTS) {
    const share = Math.max(0, Math.min(1, rest / weight));
    shares[part] = share;
    if (share < 1 && current === null) current = part;
    rest -= weight;
  }
  return { shares, current };
}

type Point = [number, number, number];
interface Shape { points: string; cls: string }

const COS = Math.cos(Math.PI / 6);

function draw(v: BuildingShares, late: Set<BuildingPart>, scale: number, ox: number, oy: number): Shape[] {
  const p = ([x, y, z]: Point) => [ox + (x - y) * COS * scale, oy + (x + y) * 0.5 * scale - z * scale];
  const pts = (list: Point[]) => list.map((q) => p(q).map((n) => n.toFixed(1)).join(',')).join(' ');
  const out: Shape[] = [];
  const poly = (list: Point[], cls: string) => out.push({ points: pts(list), cls });
  const rest = (part: BuildingPart) => (late.has(part) ? 'b-late' : 'b-rest');
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, cls: string) => {
    poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], `${cls} b-right`);
    poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], `${cls} b-left`);
    poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], `${cls} b-top`);
  };
  const openings = (z0: number, height: number, door: boolean) => {
    const cls = (v.joinery ?? 0) >= 1 ? 'b-glass' : 'b-opening';
    const sill = z0 + (door ? 0 : 0.9);
    const head = Math.min(z0 + height, z0 + 2.3);
    [[1.4, 2.9], [4.3, 5.7], [7.1, 8.6]].forEach(([a, b], i) => {
      const foot = door && i === 1 ? z0 : sill;
      if (head > foot) poly([[a!, 7, foot], [b!, 7, foot], [b!, 7, head], [a!, 7, head]], cls);
    });
    [[1.6, 2.9], [4.1, 5.4]].forEach(([a, b]) => {
      if (head > sill) poly([[10, a!, sill], [10, b!, sill], [10, b!, head], [10, a!, head]], cls);
    });
  };
  if ((v.studies ?? 0) > 0) poly([[-2.2, -2.2, 0], [12.2, -2.2, 0], [12.2, 9.2, 0], [-2.2, 9.2, 0]], 'b-plot');
  const f = v.foundations ?? 0;
  if (f < 1) box(-0.3, -0.3, 0.6 * f, 10.3, 7.3, 0.6, rest('foundations'));
  if (f > 0) box(-0.3, -0.3, 0, 10.3, 7.3, 0.6 * f, 'b-solid');
  const level = (part: BuildingPart, z0: number) => {
    const n = v[part] ?? 0;
    const h = 3 * n;
    if (n < 1) box(0, 0, z0 + h, 10, 7, z0 + 3, rest(part));
    if (n > 0) { box(0, 0, z0, 10, 7, z0 + h, 'b-solid'); openings(z0, h, part === 'ground'); }
    if (n >= 1) box(-0.25, -0.25, z0 + 3, 10.25, 7.25, z0 + 3.3, 'b-solid');
  };
  level('ground', 0.6);
  level('upper', 3.9);
  const zr = 7.2;
  const t = v.roof ?? 0;
  const x0 = -0.45, x1 = 10.45, xt = x0 + (x1 - x0) * t;
  const back = (a: number, b: number, cls: string) => poly([[a, -0.6, zr], [b, -0.6, zr], [b, 3.5, zr + 2.3], [a, 3.5, zr + 2.3]], `${cls} b-back`);
  const front = (a: number, b: number, cls: string) => poly([[a, 7.6, zr], [b, 7.6, zr], [b, 3.5, zr + 2.3], [a, 3.5, zr + 2.3]], `${cls} b-slope`);
  if (t < 1) back(xt, x1, rest('roof'));
  if (t > 0) back(x0, xt, 'b-solid');
  const g = v.gable ?? 0;
  if (g < 1) poly([[10, 0, zr], [10, 7, zr], [10, 3.5, zr + 2.15]], `${rest('gable')} b-right`);
  if (g > 0) poly(g >= 1 ? [[10, 0, zr], [10, 7, zr], [10, 3.5, zr + 2.15]] : [[10, 0, zr], [10, 7, zr], [10, 7 - 3.5 * g, zr + 2.15 * g], [10, 3.5 * g, zr + 2.15 * g]], 'b-solid b-right');
  if (t < 1) front(xt, x1, rest('roof'));
  if (t > 0) front(x0, xt, 'b-solid');
  return out;
}

/**
 * The building of a site from its overall progress. `late` hatches the part in progress (the site
 * is behind its plan); `label` is the accessible description, said in words by the caller.
 */
export function SiteBuilding({ progressPct, late = false, label, size = 'mini', className }: {
  progressPct: number; late?: boolean; label?: string; size?: 'mini' | 'line' | 'hero'; className?: string;
}) {
  const hatch = useId().replace(/:/gu, '');
  const shapes = useMemo(() => {
    const { shares, current } = sharesFromProgress(progressPct);
    return draw(shares, new Set(late && current ? [current] : []), size === 'hero' ? 24 : 22, 300, size === 'hero' ? 196 : 205);
  }, [progressPct, late, size]);
  return (
    <svg className={`site-building is-${size}${className ? ` ${className}` : ''}`} viewBox="0 0 600 450" role={label ? 'img' : undefined}
      aria-label={label} aria-hidden={label ? undefined : true} style={{ ['--hatch' as string]: `url(#${hatch})` }}>
      <defs>
        <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" className="b-hatch-bg" /><line x1="0" y1="0" x2="0" y2="6" className="b-hatch-line" />
        </pattern>
      </defs>
      {shapes.map((shape, index) => <polygon key={index} points={shape.points} className={shape.cls} />)}
    </svg>
  );
}
