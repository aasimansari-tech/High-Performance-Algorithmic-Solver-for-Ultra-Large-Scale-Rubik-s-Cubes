import React from 'react';

interface DataPoint {
  N: number;
  P: number;
  k: number;
  shiftLoadLabel: string;
}

const SPEC_POINTS: DataPoint[] = [
  { N: 4, P: 2, k: (2 * 2 + 5) / 2, shiftLoadLabel: '56' },
  { N: 16, P: 8, k: (2 * 8 + 5) / 8, shiftLoadLabel: '896' },
  { N: 64, P: 32, k: (2 * 32 + 5) / 32, shiftLoadLabel: '14.3K' },
  { N: 256, P: 128, k: (2 * 128 + 5) / 128, shiftLoadLabel: '229K' },
  { N: 1024, P: 512, k: (2 * 512 + 5) / 512, shiftLoadLabel: '3.67M' },
  { N: 16384, P: 8192, k: (2 * 8192 + 5) / 8192, shiftLoadLabel: '939M' },
  { N: 65536, P: 32768, k: (2 * 32768 + 5) / 32768, shiftLoadLabel: '15.0B' },
];

export const ScalingChart: React.FC<{ currentN: number }> = ({ currentN }) => {
  const W = 520;
  const H = 190;
  const padL = 44;
  const padR = 18;
  const padT = 16;
  const padB = 34;

  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minK = 1.8;
  const maxK = 4.6;

  const points = SPEC_POINTS.map((pt, idx) => {
    const x = padL + (idx / (SPEC_POINTS.length - 1)) * plotW;
    const y = padT + ((maxK - pt.k) / (maxK - minK)) * plotH;
    return { ...pt, x, y };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const yAsymptote = padT + ((maxK - 2.0) / (maxK - minK)) * plotH;

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h3>Batch Commutator Efficiency: k = (2P + 5) / P</h3>
          <p className="muted">
            As layer size N scales toward 65,536, moves-per-piece k converges to 2.0
          </p>
        </div>
        <span className="badge">Active N = {currentN}</span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="scaling-svg">
        <line
          x1={padL}
          y1={yAsymptote}
          x2={W - padR}
          y2={yAsymptote}
          stroke="#10b981"
          strokeDasharray="5 4"
          strokeWidth="1.5"
        />
        <text x={W - padR - 68} y={yAsymptote - 6} fill="#10b981" fontSize="10" fontFamily="monospace">
          limit k = 2.0
        </text>

        <polyline
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.5"
          points={polyline}
        />

        {points.map((p) => (
          <g key={p.N}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#4d7dff" stroke="var(--bg-elevated)" strokeWidth="1.5" />
            <text
              x={p.x}
              y={H - 12}
              textAnchor="middle"
              fill="var(--muted)"
              fontSize="10"
              fontFamily="'JetBrains Mono', monospace"
            >
              {p.N >= 1024 ? `${p.N / 1024}K` : p.N}
            </text>
            <text
              x={p.x}
              y={p.y - 9}
              textAnchor="middle"
              fill="var(--text)"
              fontSize="9.5"
              fontFamily="'JetBrains Mono', monospace"
            >
              {p.k.toFixed(2)}
            </text>
          </g>
        ))}

        <text x={8} y={padT + 10} fill="var(--muted)" fontSize="10" fontFamily="'JetBrains Mono', monospace">
          4.6
        </text>
        <text x={8} y={yAsymptote + 4} fill="#10b981" fontSize="10" fontFamily="'JetBrains Mono', monospace">
          2.0
        </text>
      </svg>
    </div>
  );
};
