import { useEffect, useRef, useState } from 'react';
import { daysBetween, formatDay, formatDayYear, todayISO, addDays } from '../core/dates';
import type { Hue, ISODate } from '../core/types';
import { Empty } from './kit';

export const PERIODS: { id: number; label: string }[] = [
  { id: 30, label: '30d' }, { id: 90, label: '90d' }, { id: 365, label: '1 ano' }, { id: 0, label: 'Tudo' },
];

const PAD = { top: 14, right: 14, bottom: 24, left: 52 };

/** Passo "redondo" (1, 2 ou 5 × 10ⁿ) para o eixo. */
function ticks(min: number, max: number): number[] {
  const rough = (max - min) / 3 || 1;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * magnitude).find((n) => n >= rough) ?? rough;
  const start = Math.floor(min / step) * step;
  return Array.from({ length: Math.ceil((max - start) / step) + 1 }, (_, i) => Number((start + i * step).toPrecision(12)));
}

/** Linha no tempo: a distância entre pontos no eixo X corresponde aos dias entre eles. */
export function LineChart({ points, days, hue, format, formatAxis = format, label }: {
  points: { x: ISODate; y: number }[]; days: number; hue: Hue; label: string;
  format: (value: number) => string; formatAxis?: (value: number) => string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setSize({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) }); });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const from = days ? addDays(todayISO(), -days) : '';
  const visible = points.filter((p) => p.x >= from && p.x <= todayISO());
  const first = visible[0];
  const last = visible.at(-1);

  let chart = null;
  if (first && last && width) {
    const span = daysBetween(first.x, last.x) || 1;
    const scale = ticks(Math.min(...visible.map((p) => p.y)), Math.max(...visible.map((p) => p.y)));
    const low = scale[0] ?? 0;
    const high = scale.at(-1) ?? 1;
    const px = (p: { x: ISODate }) => (visible.length === 1 ? (PAD.left + width - PAD.right) / 2 : PAD.left + (daysBetween(first.x, p.x) / span) * (width - PAD.left - PAD.right));
    const py = (value: number) => PAD.top + (1 - (value - low) / (high - low || 1)) * (height - PAD.top - PAD.bottom);
    const line = visible.map((p, i) => `${i ? 'L' : 'M'}${px(p).toFixed(1)},${py(p.y).toFixed(1)}`).join('');
    const base = height - PAD.bottom;
    const active = hover === null ? undefined : visible[hover];
    chart = (
      <>
        <svg
          width={width} height={height} role="img"
          aria-label={`${label}: de ${format(first.y)} em ${formatDayYear(first.x)} a ${format(last.y)} em ${formatDayYear(last.x)}`}
          onPointerLeave={() => setHover(null)}
          onPointerMove={(e) => {
            const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
            let nearest = 0;
            visible.forEach((p, i) => { const best = visible[nearest]; if (best && Math.abs(px(p) - x) < Math.abs(px(best) - x)) nearest = i; });
            setHover(nearest);
          }}
        >
          {scale.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={py(t)} y2={py(t)} className="chart-grid" />
              <text x={PAD.left - 8} y={py(t) + 4} textAnchor="end" className="chart-text">{formatAxis(t)}</text>
            </g>
          ))}
          <text x={px(first)} y={height - 6} textAnchor={visible.length === 1 ? 'middle' : 'start'} className="chart-text">{formatDay(first.x)}</text>
          {visible.length > 1 && <text x={width - PAD.right} y={height - 6} textAnchor="end" className="chart-text">{formatDay(last.x)}</text>}
          {visible.length > 1 && <path d={`${line}L${px(last)},${base}L${px(first)},${base}Z`} className="chart-area" />}
          <path d={line} pathLength={1} className="chart-line" />
          {visible.length <= 40 && visible.map((p) => <circle key={p.x} cx={px(p)} cy={py(p.y)} r={3} className="chart-dot" />)}
          {active && (
            <>
              <line x1={px(active)} x2={px(active)} y1={PAD.top} y2={base} className="chart-cursor" />
              <circle cx={px(active)} cy={py(active.y)} r={5} className="chart-dot is-active" />
            </>
          )}
        </svg>
        {active && (
          <div className="chart-tip" style={{ left: Math.min(Math.max(px(active), 70), width - 70), top: py(active.y) }}>
            <strong>{format(active.y)}</strong><span>{formatDayYear(active.x)}</span>
          </div>
        )}
      </>
    );
  }
  return <div className="chart" data-hue={hue} ref={box}>{first ? chart : <Empty>Sem registros neste período.</Empty>}</div>;
}

export function Donut({ parts, center, label }: { parts: { name: string; value: number; color: string }[]; center: string; label: string }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const shares = parts.map((p) => (p.value / total) * 100);
  return (
    <svg viewBox="0 0 120 120" className="donut" role="img" aria-label={label}>
      {parts.map((p, i) => {
        const share = shares[i] ?? 0;
        const start = shares.slice(0, i).reduce((sum, s) => sum + s, 0);
        const dash = Math.max(share - (parts.length > 1 ? 1.2 : 0), 0.5);
        return (
          <circle key={p.name} cx="60" cy="60" r="48" pathLength={100} stroke={p.color} strokeDasharray={`${dash} ${100 - dash}`} strokeDashoffset={-start}>
            <title>{`${p.name}: ${Math.round(share)}%`}</title>
          </circle>
        );
      })}
      <text x="60" y="64" textAnchor="middle">{center}</text>
    </svg>
  );
}

export function Meter({ value, hue, label }: { value: number; hue: Hue; label: string }) {
  return (
    <div className="meter" data-hue={hue} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} aria-label={label}>
      <span style={{ scale: `${Math.min(100, Math.max(0, value)) / 100} 1` }} />
    </div>
  );
}

/** Barra em partes, uma por item; com itens demais vira uma barra contínua. */
export function Steps({ done, total, what }: { done: number; total: number; what: string }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="steps">
      <p><span>{done} de {total} {what}</span><b className="mono">{percent}%</b></p>
      {total <= 24
        ? <div className="steps-bar">{Array.from({ length: total }, (_, i) => <i key={i} data-done={i < done || undefined} />)}</div>
        : <Meter value={percent} hue="gold" label={`${percent}%`} />}
    </div>
  );
}
