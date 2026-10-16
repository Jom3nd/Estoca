import { useEffect, useState, type MouseEvent, type TouchEvent } from "react";

export interface Point {
  label: string;
  value: number;
}

function niceMax(v: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1))));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * p >= v) return step * p;
  return 10 * p;
}

/** Gráfico de área com tooltip ao passar o mouse ou tocar. */
export function AreaChart({
  data,
  height = 240,
  unit = "",
}: {
  data: Point[];
  height?: number;
  unit?: string;
}) {
  const W = 640;
  const H = height;
  const padL = 40;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const [hover, setHover] = useState<number | null>(null);

  const n = data.length;
  const top = niceMax(Math.max(1, ...data.map((d) => d.value)));
  const x = (i: number) => padL + (i * (W - padL - padR)) / Math.max(1, n - 1);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / top);

  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(n - 1).toFixed(1)} ${H - padB} L${x(0).toFixed(1)} ${H - padB} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * top);

  const pick = (clientX: number, el: SVGSVGElement) => {
    const rect = el.getBoundingClientRect();
    const rel = ((clientX - rect.left) / rect.width) * W;
    const idx = Math.round((rel - padL) / ((W - padL - padR) / Math.max(1, n - 1)));
    setHover(Math.max(0, Math.min(n - 1, idx)));
  };

  const active = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label="Gráfico de área"
        onMouseMove={(e: MouseEvent<SVGSVGElement>) => pick(e.clientX, e.currentTarget)}
        onTouchMove={(e: TouchEvent<SVGSVGElement>) => pick(e.touches[0].clientX, e.currentTarget)}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2A7E69" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2A7E69" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#EAE4D9" strokeWidth="1" />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#98A39E">
              {Math.round(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % 5 === 0 || i === n - 1 ? (
            <text key={d.label + i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#98A39E">
              {d.label}
            </text>
          ) : null,
        )}
        <path d={area} fill="url(#areaFill)" />
        <path
          d={line}
          fill="none"
          stroke="#1F6556"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          className="animate-draw"
        />
        {hover !== null && active && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} stroke="#98A39E" strokeDasharray="3 4" />
            <circle cx={x(hover)} cy={y(active.value)} r="5.5" fill="#fff" stroke="#1F6556" strokeWidth="2.5" />
          </g>
        )}
      </svg>
      {active && hover !== null && (
        <div
          className="pointer-events-none absolute top-1 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-[12.5px] text-paper shadow-lift"
          style={{ left: `${(x(hover) / W) * 100}%` }}
        >
          <div className="text-ink-4">{active.label}</div>
          <div className="num font-semibold">
            {active.value.toLocaleString("pt-BR")} {unit}
          </div>
        </div>
      )}
    </div>
  );
}

export interface BarRow {
  label: string;
  value: number;
  display: string;
  hint?: string;
}

/** Lista de barras horizontais que crescem ao entrar na tela. */
export function BarList({ rows, color = "bg-pine-500" }: { rows: BarRow[]; color?: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 60);
    return () => clearTimeout(t);
  }, []);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3.5">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="truncate font-medium text-ink">{r.label}</span>
            <span className="num shrink-0 text-ink-3">
              {r.display}
              {r.hint && <span className="ml-1.5 text-ink-4">{r.hint}</span>}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-paper-2">
            <div
              className={`h-full rounded-full ${color} transition-[width] duration-700 ease-out`}
              style={{ width: ready ? `${Math.max(2, (r.value / max) * 100)}%` : "0%", transitionDelay: `${i * 50}ms` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
