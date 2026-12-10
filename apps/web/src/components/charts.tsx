// Small SVG charts (spec 020): no chart library, theme tokens only, one main series in brand orange
// and a gray comparison. Every chart has a text alternative (aria-label) for screen readers.
import { useState, type KeyboardEvent, type ReactNode } from 'react';

const W = 600;

const niceMax = (value: number) => {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((candidate) => candidate * power >= value / 4) ?? 10;
  return Math.ceil(value / (step * power)) * step * power;
};

export const compact = (value: number, locale: string) =>
  new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

export function Legend({ items }: { items: { label: ReactNode; color: string; dashed?: boolean }[] }) {
  return (
    <div className="legend">
      {items.map((item, index) => (
        <span key={index}><i className={item.dashed ? 'dash' : ''} style={{ ['--c' as string]: item.color }} />{item.label}</span>
      ))}
    </div>
  );
}

/** Area (main) + dashed line (comparison) over labelled points. Spec 089: the reader points (mouse,
 *  finger or arrow keys) and reads the exact values; the gap between the two lines can be shaded;
 *  the last point can be marked as in progress; the line draws itself once. */
export function AreaChart({ labels, main, compare, height = 220, locale, label, format, names, gap, partial }: {
  labels: string[]; main: number[]; compare?: number[]; height?: number; locale: string; label: string;
  format?: (value: number) => string; names?: { main: string; compare?: string; gap?: string }; gap?: boolean; partial?: boolean;
}) {
  const [at, setAt] = useState<number | null>(null);
  const pad = { l: 56, r: 12, t: 12, b: 26 };
  const max = niceMax(Math.max(1, ...main, ...(compare ?? [])));
  const iw = W - pad.l - pad.r; const ih = height - pad.t - pad.b;
  const x = (index: number) => pad.l + (labels.length <= 1 ? iw / 2 : (index / (labels.length - 1)) * iw);
  const y = (value: number) => pad.t + ih - (value / max) * ih;
  const path = (values: number[]) => values.map((value, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(' ');
  const ticks = [0, .25, .5, .75, 1].map((ratio) => ratio * max);
  const show = format ?? ((value: number) => compact(value, locale));
  const last = main.length - 1;
  const gapPath = gap && compare?.length === main.length
    ? `${path(compare)} ${main.map((_, i) => `L${x(last - i).toFixed(1)} ${y(main[last - i]!).toFixed(1)}`).join(' ')} Z` : null;
  const step = labels.length > 1 ? iw / (labels.length - 1) : iw;
  const key = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); setAt((current) => Math.min(last, (current ?? -1) + 1)); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); setAt((current) => Math.max(0, (current ?? last + 1) - 1)); }
    if (event.key === 'Escape') setAt(null);
  };
  const tipX = at === null ? 0 : Math.min(Math.max(x(at), pad.l + 80), W - pad.r - 80);
  return (
    <div className="chart-wrap">
      <svg className="chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} tabIndex={0} onKeyDown={key} onMouseLeave={() => setAt(null)} onBlur={() => setAt(null)}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="grid-line" x1={pad.l} x2={W - pad.r} y1={y(tick)} y2={y(tick)} />
            <text x={pad.l - 8} y={y(tick) + 4} textAnchor="end">{compact(tick, locale)}</text>
          </g>
        ))}
        {labels.map((text, index) => <text key={text + index} x={x(index)} y={height - 6} textAnchor="middle" className={at === index ? 'on' : undefined}>{text}</text>)}
        {gapPath ? <path d={gapPath} fill="var(--bad)" opacity=".08" className="chart-fade" /> : null}
        {main.length ? (
          <>
            {gapPath ? null : <path d={`${path(main)} L${x(last)} ${pad.t + ih} L${x(0)} ${pad.t + ih} Z`} fill="var(--data-1)" opacity=".12" className="chart-fade" />}
            <path d={path(main)} fill="none" stroke="var(--data-1)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className="chart-draw" pathLength={1} />
            {partial && last > 0 ? <path d={`M${x(last - 1)} ${y(main[last - 1]!)} L${x(last)} ${y(main[last]!)}`} fill="none" stroke="var(--surface)" strokeWidth="3" strokeDasharray="3 5" /> : null}
          </>
        ) : null}
        {compare?.length ? <path d={path(compare)} fill="none" stroke="var(--ink-faint)" strokeWidth="2" strokeDasharray="5 4" className="chart-fade" /> : null}
        {at !== null ? (
          <g>
            <line x1={x(at)} x2={x(at)} y1={pad.t} y2={pad.t + ih} stroke="var(--ink)" opacity=".3" />
            <circle cx={x(at)} cy={y(main[at] ?? 0)} r="5.5" fill="var(--surface)" stroke="var(--data-1)" strokeWidth="2.5" />
            {compare?.[at] !== undefined ? <circle cx={x(at)} cy={y(compare[at]!)} r="4" fill="var(--surface)" stroke="var(--ink-faint)" strokeWidth="2" /> : null}
          </g>
        ) : null}
        {labels.map((_, index) => (
          <rect key={`hit${index}`} x={x(index) - step / 2} y={0} width={step} height={height} fill="transparent"
            onMouseEnter={() => setAt(index)} onTouchStart={() => setAt(index)} />
        ))}
      </svg>
      {at !== null ? (
        <div className="chart-tip" style={{ left: `${(tipX / W) * 100}%` }} role="status">
          <b>{labels[at]}</b>
          <span><i style={{ background: 'var(--data-1)' }} />{names?.main ?? ''} <b className="num">{show(main[at] ?? 0)}</b></span>
          {compare?.[at] !== undefined ? <span><i className="dash" />{names?.compare ?? ''} <b className="num">{show(compare[at]!)}</b></span> : null}
          {gap && compare?.[at] !== undefined && names?.gap ? <span><i style={{ background: 'var(--bad)' }} />{names.gap} <b className="num">{show(Math.max(0, compare[at]! - (main[at] ?? 0)))}</b></span> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Vertical bars, one or several series per category; pointing a category shows its values. */
export function BarChart({ categories, series, height = 220, locale, label, highlight, format }: {
  categories: string[]; series: { values: number[]; color: string; name?: string }[]; height?: number; locale: string; label: string; highlight?: number;
  format?: (value: number) => string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const pad = { l: 48, r: 8, t: 14, b: 28 };
  const max = niceMax(Math.max(1, ...series.flatMap((serie) => serie.values)));
  const iw = W - pad.l - pad.r; const ih = height - pad.t - pad.b;
  const band = iw / Math.max(1, categories.length);
  const barW = Math.min(36, (band * .7) / series.length);
  const y = (value: number) => pad.t + ih - (Math.max(0, value) / max) * ih;
  const show = format ?? ((value: number) => compact(value, locale));
  const focus = at ?? highlight;
  const key = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); setAt((current) => Math.min(categories.length - 1, (current ?? -1) + 1)); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); setAt((current) => Math.max(0, (current ?? categories.length) - 1)); }
    if (event.key === 'Escape') setAt(null);
  };
  const tipX = at === null ? 0 : Math.min(Math.max(pad.l + band * at + band / 2, pad.l + 80), W - pad.r - 80);
  return (
    <div className="chart-wrap">
      <svg className="chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} tabIndex={0} onKeyDown={key} onMouseLeave={() => setAt(null)} onBlur={() => setAt(null)}>
        {[0, .5, 1].map((ratio) => (
          <g key={ratio}>
            <line className="grid-line" x1={pad.l} x2={W - pad.r} y1={y(ratio * max)} y2={y(ratio * max)} />
            <text x={pad.l - 8} y={y(ratio * max) + 4} textAnchor="end">{compact(ratio * max, locale)}</text>
          </g>
        ))}
        {categories.map((category, index) => {
          const center = pad.l + band * index + band / 2;
          const start = center - (barW * series.length) / 2;
          return (
            <g key={category} opacity={focus === undefined || focus === null || focus === index ? 1 : .5} onMouseEnter={() => setAt(index)} onTouchStart={() => setAt(index)}>
              <rect x={pad.l + band * index} y={pad.t} width={band} height={ih} fill={at === index ? 'var(--sunken)' : 'transparent'} />
              {series.map((serie, serieIndex) => (
                <rect key={serieIndex} className="chart-bar" style={{ animationDelay: `${index * 30}ms` }} x={start + serieIndex * barW + 1} y={y(serie.values[index] ?? 0)} width={barW - 2}
                  height={Math.max(1, pad.t + ih - y(serie.values[index] ?? 0))} rx="3" fill={serie.color} />
              ))}
              <text x={center} y={height - 8} textAnchor="middle" className={at === index ? 'on' : undefined}>{category}</text>
            </g>
          );
        })}
      </svg>
      {at !== null ? (
        <div className="chart-tip" style={{ left: `${(tipX / W) * 100}%` }} role="status">
          <b>{categories[at]}</b>
          {series.map((serie, index) => <span key={index}><i style={{ background: serie.color }} />{serie.name ?? ''} <b className="num">{show(serie.values[at] ?? 0)}</b></span>)}
        </div>
      ) : null}
    </div>
  );
}

/** Spec 090: money in above the line, money out below, the month's balance as a line. Pointing a
 *  month shows its three values. Values come from the server; only positions are computed here. */
export function NetChart({ categories, inValues, outValues, height = 260, locale, label, format, names }: {
  categories: string[]; inValues: number[]; outValues: number[]; height?: number; locale: string; label: string;
  format?: (value: number) => string; names: { in: string; out: string; net: string };
}) {
  const [at, setAt] = useState<number | null>(null);
  const pad = { l: 52, r: 10, t: 12, b: 26 };
  const nets = inValues.map((value, index) => value - (outValues[index] ?? 0));
  const max = niceMax(Math.max(1, ...inValues, ...outValues, ...nets.map(Math.abs)));
  const iw = W - pad.l - pad.r; const ih = height - pad.t - pad.b;
  const zero = pad.t + ih / 2;
  const y = (value: number) => zero - (value / max) * (ih / 2);
  const band = iw / Math.max(1, categories.length);
  const barW = Math.min(30, band * .6);
  const cx = (index: number) => pad.l + band * index + band / 2;
  const show = format ?? ((value: number) => compact(value, locale));
  const line = nets.map((value, index) => `${index ? 'L' : 'M'}${cx(index).toFixed(1)} ${y(value).toFixed(1)}`).join(' ');
  const key = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); setAt((current) => Math.min(categories.length - 1, (current ?? -1) + 1)); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); setAt((current) => Math.max(0, (current ?? categories.length) - 1)); }
    if (event.key === 'Escape') setAt(null);
  };
  const tipX = at === null ? 0 : Math.min(Math.max(cx(at), pad.l + 80), W - pad.r - 80);
  return (
    <div className="chart-wrap">
      <svg className="chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} tabIndex={0} onKeyDown={key} onMouseLeave={() => setAt(null)} onBlur={() => setAt(null)}>
        {[1, .5, -.5, -1].map((ratio) => (
          <g key={ratio}>
            <line className="grid-line" x1={pad.l} x2={W - pad.r} y1={y(ratio * max)} y2={y(ratio * max)} />
            <text x={pad.l - 8} y={y(ratio * max) + 4} textAnchor="end">{compact(Math.abs(ratio * max), locale)}</text>
          </g>
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={zero} y2={zero} stroke="var(--ink)" opacity=".45" />
        {categories.map((category, index) => (
          <g key={category + index} onMouseEnter={() => setAt(index)} onTouchStart={() => setAt(index)} opacity={at === null || at === index ? 1 : .55}>
            <rect x={pad.l + band * index} y={pad.t} width={band} height={ih} fill={at === index ? 'var(--sunken)' : 'transparent'} />
            <rect className="chart-bar" style={{ animationDelay: `${index * 30}ms` }} x={cx(index) - barW / 2} y={y(inValues[index] ?? 0)} width={barW} height={Math.max(1, zero - y(inValues[index] ?? 0))} rx="3" fill="var(--data-4)" />
            <rect className="chart-bar down" style={{ animationDelay: `${index * 30}ms` }} x={cx(index) - barW / 2} y={zero} width={barW} height={Math.max(1, y(-(outValues[index] ?? 0)) - zero)} rx="3" fill="var(--data-3)" />
            <text x={cx(index)} y={height - 8} textAnchor="middle" className={at === index ? 'on' : undefined}>{category}</text>
          </g>
        ))}
        <path d={line} fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" className="chart-draw" pathLength={1} />
        {nets.map((value, index) => <circle key={index} cx={cx(index)} cy={y(value)} r={at === index ? 5 : 3} fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />)}
      </svg>
      {at !== null ? (
        <div className="chart-tip" style={{ left: `${(tipX / W) * 100}%` }} role="status">
          <b>{categories[at]}</b>
          <span><i style={{ background: 'var(--data-4)' }} />{names.in} <b className="num">{show(inValues[at] ?? 0)}</b></span>
          <span><i style={{ background: 'var(--data-3)' }} />{names.out} <b className="num">{show(outValues[at] ?? 0)}</b></span>
          <span><i className="dash" />{names.net} <b className="num">{show(nets[at] ?? 0)}</b></span>
        </div>
      ) : null}
    </div>
  );
}

/** Horizontal comparison bars with their value (budget vs spent vs collected…). */
export function HBars({ items, format }: { items: { label: string; value: number; color: string }[]; format: (value: number) => string }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <div className="stack" style={{ gap: '.6rem' }}>
      {items.map((item) => (
        <div key={item.label} className="stack" style={{ gap: '.2rem' }}>
          <div className="row nowrap small"><span className="muted grow">{item.label}</span><b className="num">{format(item.value)}</b></div>
          <div className="progress" style={{ height: 10 }}><span style={{ width: `${(item.value / max) * 100}%`, background: item.color }} /></div>
        </div>
      ))}
    </div>
  );
}

/** Donut with a centered value; segments in the given colors. */
export function Donut({ segments, size = 160, thickness = 18, center, label }: {
  segments: { value: number; color: string; label?: string }[]; size?: number; thickness?: number; center?: ReactNode; label: string;
}) {
  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="donut-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--surface-3)" strokeWidth={thickness} />
        {total > 0 ? segments.map((segment, index) => {
          const length = (Math.max(0, segment.value) / total) * circumference;
          const element = (
            <circle key={index} cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={segment.color} strokeWidth={thickness}
              strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
          );
          offset += length;
          return element;
        }) : null}
      </svg>
      {center ? <div className="d-center">{center}</div> : null}
    </div>
  );
}

export function Sparkline({ values, color = 'var(--brand)', width = 90, height = 26 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const max = Math.max(...values); const min = Math.min(...values); const span = max - min || 1;
  const points = values.map((value, index) => `${(index / (values.length - 1)) * width},${height - 2 - ((value - min) / span) * (height - 4)}`).join(' ');
  return <svg width={width} height={height} aria-hidden><polyline points={points} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" /></svg>;
}

/** Score gauge 0–100 (half circle). */
export function Gauge({ value, label, size = 170 }: { value: number; label: string; size?: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = size / 2 - 12;
  const circumference = Math.PI * radius;
  const color = clamped >= 70 ? 'var(--bad)' : clamped >= 40 ? 'var(--warn)' : 'var(--ok)';
  return (
    <svg width={size} height={size / 2 + 12} viewBox={`0 0 ${size} ${size / 2 + 12}`} role="img" aria-label={label}>
      <path d={`M12 ${size / 2} A${radius} ${radius} 0 0 1 ${size - 12} ${size / 2}`} fill="none" stroke="var(--surface-3)" strokeWidth="14" strokeLinecap="round" />
      <path d={`M12 ${size / 2} A${radius} ${radius} 0 0 1 ${size - 12} ${size / 2}`} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
        strokeDasharray={`${(clamped / 100) * circumference} ${circumference}`} />
      <text x={size / 2} y={size / 2 - 4} textAnchor="middle" style={{ fontSize: 30, fontWeight: 700, fill: 'var(--ink)' }}>{Math.round(clamped)}</text>
      <text x={size / 2} y={size / 2 + 10} textAnchor="middle" style={{ fontSize: 12, fill: 'var(--ink-faint)' }}>/ 100</text>
    </svg>
  );
}
