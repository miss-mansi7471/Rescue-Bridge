import { useMemo, useState } from 'react';
import type { TrendBucket } from '../utils/incidentLogic';

interface IncidentTrendChartProps {
  data: TrendBucket[];
}

export function IncidentTrendChart({ data }: IncidentTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 560;
  const height = 188;
  const padLeft = 28;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 28;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const { stepX, pointsTotal, pointsCrit, totalLinePath, critLinePath, areaPath } = useMemo(() => {
    const computedMax = Math.max(2, ...data.map((d) => d.total));
    const computedStepX = data.length > 1 ? innerW / (data.length - 1) : innerW;

    const pTotal = data.map((d, i) => ({
      x: padLeft + i * computedStepX,
      y: padTop + innerH - (d.total / computedMax) * innerH,
      d,
    }));

    const pCrit = data.map((d, i) => ({
      x: padLeft + i * computedStepX,
      y: padTop + innerH - (d.criticalHigh / computedMax) * innerH,
      d,
    }));

    const buildSmoothPath = (pts: Array<{ x: number; y: number }>) => {
      if (pts.length === 0) return '';
      if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
      let path = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const mx = (p0.x + p1.x) / 2;
        path += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
      }
      return path;
    };

    const tPath = buildSmoothPath(pTotal);
    const cPath = buildSmoothPath(pCrit);
    const aPath =
      pTotal.length > 0
        ? `${tPath} L ${pTotal[pTotal.length - 1].x} ${padTop + innerH} L ${pTotal[0].x} ${padTop + innerH} Z`
        : '';

    return {
      stepX: computedStepX,
      pointsTotal: pTotal,
      pointsCrit: pCrit,
      totalLinePath: tPath,
      critLinePath: cPath,
      areaPath: aPath,
    };
  }, [data, innerW, innerH]);

  const maxVal = Math.max(2, ...data.map((d) => d.total));
  const hovered = hoveredIdx !== null ? pointsTotal[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 overflow-visible select-none"
        role="img"
        aria-label="Incident trend over recent time intervals"
      >
        <defs>
          <linearGradient id="rb-trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6d28d9" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6d28d9" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((ratio) => {
          const yPos = padTop + innerH * (1 - ratio);
          const tickVal = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={yPos}
                x2={width - padRight}
                y2={yPos}
                stroke="#ede9fe"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={yPos + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono tabular-nums"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {/* Area & Curves */}
        {areaPath && <path d={areaPath} fill="url(#rb-trend-fill)" />}
        {totalLinePath && (
          <path
            d={totalLinePath}
            fill="none"
            stroke="#6d28d9"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        )}
        {critLinePath && (
          <path
            d={critLinePath}
            fill="none"
            stroke="#dc2626"
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinecap="round"
          />
        )}

        {/* Interactive Column Hit Areas & Dots */}
        {pointsTotal.map((pt, i) => {
          const isHovered = hoveredIdx === i;
          return (
            <g key={`${pt.d.label}-${i}`}>
              {isHovered && (
                <line
                  x1={pt.x}
                  y1={padTop}
                  x2={pt.x}
                  y2={padTop + innerH}
                  stroke="#c4b5fd"
                  strokeWidth="1"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5 : 3.5}
                fill="#6d28d9"
                stroke="#ffffff"
                strokeWidth="2"
              />
              <circle
                cx={pointsCrit[i].x}
                cy={pointsCrit[i].y}
                r={isHovered ? 4 : 2.5}
                fill="#dc2626"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <text
                x={pt.x}
                y={height - 6}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {pt.d.label}
              </text>
              <rect
                x={pt.x - Math.max(20, stepX / 2)}
                y={padTop}
                width={Math.max(40, stepX)}
                height={innerH + 16}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute top-2 right-2 bg-[#131b3a] text-white rounded-lg px-3 py-2 text-xs shadow-sm space-y-0.5 tabular-nums"
          role="status"
        >
          <div className="font-mono text-[11px] text-violet-200">{hovered.d.label}</div>
          <div>
            Total: <strong className="font-mono">{hovered.d.total}</strong> · High/Crit:{' '}
            <strong className="font-mono text-rose-300">{hovered.d.criticalHigh}</strong>
          </div>
        </div>
      )}
    </div>
  );
}
