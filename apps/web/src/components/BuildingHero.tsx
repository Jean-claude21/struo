// Landing hero (spec 089): a building rises while the visitor scrolls, from the dashed plan to the
// handover. The page opens on the plan and the foundations (autoplay), the scroll builds the rest;
// four steps of Struo and four real events of the product appear at the same moments. Pure SVG,
// geometry computed once; React only re-renders when an element is built (the counter and the
// step bars are moved through refs). With reduced motion, the building is shown finished.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Camera, CheckCheck, FileCheck2, KeyRound, type LucideIcon } from 'lucide-react';

type Material = 'ground' | 'slab' | 'col' | 'brick' | 'glass' | 'roof';
interface Box { x: number; y: number; z: number; w: number; d: number; h: number; m: Material; t: number }

const COLORS: Record<Material, [string, string, string]> = {
  ground: ['#6e3520', '#4e2516', '#5c2c1a'],
  slab: ['#dedbd0', '#a8a59a', '#c2bfb4'],
  col: ['#cfccc1', '#9c998e', '#b4b1a6'],
  brick: ['#d96a3f', '#9b3818', '#b9461e'],
  glass: ['#f6d29a', '#d9a35f', '#eab979'],
  roof: ['#2a3a2f', '#1d2a21', '#24332a'],
};
const LIT: [string, string, string] = ['#ffe2a8', '#f0b862', '#f7c97c'];
const AUTOPLAY = 0.34;

/** The building, element by element, each with the progress at which it is built. */
function building(): Box[] {
  const boxes: Box[] = [];
  const add = (x: number, y: number, z: number, w: number, d: number, h: number, m: Material, t: number) => boxes.push({ x, y, z, w, d, h, m, t });
  add(-1.2, -1.2, -0.25, 8.4, 6.4, 0.25, 'ground', 0);
  const cols: [number, number][] = [[0, 0], [2.85, 0], [5.7, 0], [0, 3.7], [2.85, 3.7], [5.7, 3.7]];
  cols.forEach(([x, y], i) => add(x, y, -0.18, 0.3, 0.3, 0.18, 'col', 0.04 + i * 0.01));
  add(0, 0, 0, 6, 4, 0.3, 'slab', 0.12);
  const level = (z: number, t: number) => {
    cols.forEach(([x, y], i) => add(x, y, z, 0.3, 0.3, 2.4, 'col', t + i * 0.012));
    add(0, 0, z, 0.3, 4, 2.4, 'brick', t + 0.1);
    add(0, 0, z, 6, 0.3, 2.4, 'brick', t + 0.1);
    add(0.3, 3.7, z, 1.0, 0.3, 2.4, 'brick', t + 0.12);
    add(1.3, 3.75, z + 0.7, 1.0, 0.2, 1.3, 'glass', t + 0.2);
    add(1.3, 3.7, z, 1.0, 0.3, 0.7, 'brick', t + 0.12);
    add(1.3, 3.7, z + 2.0, 1.0, 0.3, 0.4, 'brick', t + 0.12);
    add(2.3, 3.7, z, 1.6, 0.3, 2.4, 'brick', t + 0.13);
    add(3.9, 3.75, z + 0.7, 1.0, 0.2, 1.3, 'glass', t + 0.21);
    add(3.9, 3.7, z, 1.0, 0.3, 0.7, 'brick', t + 0.13);
    add(3.9, 3.7, z + 2.0, 1.0, 0.3, 0.4, 'brick', t + 0.13);
    add(4.9, 3.7, z, 0.8, 0.3, 2.4, 'brick', t + 0.14);
    add(5.7, 0.3, z, 0.3, 1.2, 2.4, 'brick', t + 0.14);
    add(5.75, 1.5, z + 0.7, 0.2, 1.1, 1.3, 'glass', t + 0.21);
    add(5.7, 1.5, z, 0.3, 1.1, 0.7, 'brick', t + 0.14);
    add(5.7, 1.5, z + 2.0, 0.3, 1.1, 0.4, 'brick', t + 0.14);
    add(5.7, 2.6, z, 0.3, 1.1, 2.4, 'brick', t + 0.15);
    add(0, 0, z + 2.4, 6, 4, 0.3, 'slab', t + 0.17);
  };
  level(0.3, 0.2);
  level(3.0, 0.42);
  level(5.7, 0.62);
  add(0, 0, 8.4, 6, 4, 0.12, 'roof', 0.86);
  add(0, 3.85, 8.4, 6, 0.15, 0.45, 'brick', 0.88);
  add(5.85, 0, 8.4, 0.15, 3.85, 0.45, 'brick', 0.88);
  return boxes.sort((a, b) => (a.z - b.z) || ((a.x + a.y) - (b.x + b.y)));
}

const S = 46, C = 0.866;
const project = (x: number, y: number, z: number) => `${((x - y) * C * S).toFixed(1)},${((x + y) * 0.5 * S - z * S).toFixed(1)}`;
const point = (x: number, y: number, z: number) => [(x - y) * C * S, (x + y) * 0.5 * S - z * S] as const;

interface Face { points: string; box: number; side: 0 | 1 | 2 }
function facesOf(boxes: Box[]): Face[] {
  return boxes.flatMap((b, box) => {
    const { x, y, z, w, d, h } = b;
    const poly = (corners: [number, number, number][]) => corners.map((c) => project(...c)).join(' ');
    return [
      { points: poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]), box, side: 0 as const },
      { points: poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]), box, side: 1 as const },
      { points: poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]), box, side: 2 as const },
    ];
  });
}

export interface HeroStep { title: string; text: string }
export interface HeroEvent { title: string; detail: string }
const EVENT_AT = [0.2, 0.47, 0.66, 0.9];
const EVENT_ICONS: LucideIcon[] = [Camera, CheckCheck, FileCheck2, KeyRound];
const EVENT_PLACES = [['60%', '74%'], ['64%', '50%'], ['2%', '42%'], ['4%', '20%']];
const STEP_AT = [0, 0.18, 0.45, 0.75, 1.01];

export function BuildingHero({ copy, steps, events, counterLabel, label }: {
  copy: ReactNode; steps: HeroStep[]; events: HeroEvent[]; counterLabel: string; label: string;
}) {
  const boxes = useMemo(building, []);
  const faces = useMemo(() => facesOf(boxes), [boxes]);
  const thresholds = useMemo(() => [...new Set(boxes.map((b) => b.t))].sort((a, b) => a - b), [boxes]);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const [p, setP] = useState(0);
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setCalm(true); setP(1); paint(1); return; }
    let auto = 0, scrolled = 0, frame = 0, shown = -1;
    const apply = () => {
      frame = 0;
      const value = Math.max(auto, scrolled > 0 ? AUTOPLAY + scrolled * (1 - AUTOPLAY) : 0);
      paint(value);
      const step = thresholds.filter((t) => t <= value).length + EVENT_AT.filter((t) => t <= value).length * 100;
      if (step !== shown) { shown = step; setP(value); }
    };
    const request = () => { if (!frame) frame = requestAnimationFrame(apply); };
    const start = performance.now();
    let autoFrame = 0;
    const play = (now: number) => {
      const k = Math.min(1, (now - start) / 2600);
      auto = AUTOPLAY * (1 - (1 - k) ** 3);
      request();
      if (k < 1) autoFrame = requestAnimationFrame(play);
    };
    autoFrame = requestAnimationFrame(play);
    const onScroll = () => {
      const node = section.current, inner = stage.current;
      if (!node || !inner) return;
      const rect = node.getBoundingClientRect();
      scrolled = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height - inner.offsetHeight)));
      request();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(autoFrame); window.removeEventListener('scroll', onScroll); };
  }, [thresholds]);

  // The counter and the step bars follow every frame without re-rendering the drawing.
  function paint(value: number) {
    const pct = Math.round(value * 100);
    if (counter.current) counter.current.textContent = String(pct);
    if (meter.current) meter.current.style.width = `${pct}%`;
    bars.current.forEach((bar, i) => {
      if (!bar) return;
      const k = Math.max(0, Math.min(1, (value - STEP_AT[i]!) / (STEP_AT[i + 1]! - STEP_AT[i]!)));
      bar.style.width = `${Math.round(k * 100)}%`;
      bar.dataset.on = value >= STEP_AT[i]! && value < STEP_AT[i + 1]! ? '1' : '0';
    });
  }

  const mast = point(7.4, -1, 0), top = point(7.4, -1, 10.4), jib0 = point(1, -1, 10.4), jib1 = point(8.8, -1, 10.4);
  const hookX = point(3.2, -1, 10.4)[0];
  const hookZ = Math.max(3, 10.4 - 1.2 - (1 - Math.abs(Math.sin(p * Math.PI * 3))) * 2.4);
  const hookY = point(3.2, -1, hookZ)[1];
  const craneOn = p > 0.08 && p < 0.9;

  return (
    <section className="hb" ref={section} aria-label={label}>
      <div className="hb-stage" ref={stage}>
        <div className="hb-copy">
          {copy}
          <ol className="hb-steps">
            {steps.map((step, i) => (
              <li key={step.title} className={p >= STEP_AT[i]! ? 'hb-reached' : undefined}>
                <span className="hb-bar"><span ref={(node) => { bars.current[i] = node; }} /></span>
                <b>{step.title}</b>
                <span>{step.text}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="hb-visual">
          <svg viewBox="-300 -540 680 840" role="img" aria-label={label}>
            <g className={`hb-crane${craneOn ? ' hb-on' : ''}`} aria-hidden="true">
              <line x1={mast[0]} y1={mast[1]} x2={top[0]} y2={top[1]} />
              <g className="hb-jib" style={{ transformOrigin: `${top[0]}px ${top[1]}px` }}>
                <line x1={jib0[0]} y1={jib0[1]} x2={jib1[0]} y2={jib1[1]} />
                <line className="hb-cable" x1={hookX} y1={jib0[1]} x2={hookX} y2={hookY} />
                <rect x={hookX - 11} y={hookY} width="22" height="12" />
              </g>
            </g>
            {faces.map((face, i) => {
              const box = boxes[face.box]!;
              const built = p >= box.t;
              const lit = box.m === 'glass' && p >= 0.93;
              const fill = built ? (lit ? LIT : COLORS[box.m])[face.side] : 'transparent';
              return <polygon key={i} points={face.points} className={built ? (box.t > 0 && !calm ? 'hb-built hb-drop' : 'hb-built') : 'hb-plan'} style={{ fill }} />;
            })}
          </svg>
          {events.map((event, i) => {
            const Icon = EVENT_ICONS[i]!;
            const [left, topPos] = EVENT_PLACES[i]!;
            return (
              <div key={event.title} className={`hb-event${p >= EVENT_AT[i]! ? ' hb-on' : ''}`} style={{ left, top: topPos }} aria-hidden={p < EVENT_AT[i]!}>
                <span><Icon size={15} /></span>
                <span><b>{event.title}</b><small>{event.detail}</small></span>
              </div>
            );
          })}
          <div className="hb-counter" aria-hidden="true">
            <small>{counterLabel}</small>
            <b><span ref={counter}>0</span><i> %</i></b>
            <span className="hb-meter"><span ref={meter} /></span>
          </div>
        </div>
      </div>
    </section>
  );
}
