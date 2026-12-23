import React, { useState } from 'react';
import { Activity } from 'lucide-react';
import { BenchmarkPoint, runLiveBenchmark } from '../engine/rcubeEngine';

interface DataPoint {
  N: number;
  P: number;
  k: number;
}

const SPEC_POINTS: DataPoint[] = [
  { N: 4, P: 2, k: (2 * 2 + 5) / 2 },
  { N: 16, P: 8, k: (2 * 8 + 5) / 8 },
  { N: 64, P: 32, k: (2 * 32 + 5) / 32 },
  { N: 256, P: 128, k: (2 * 128 + 5) / 128 },
  { N: 1024, P: 512, k: (2 * 512 + 5) / 512 },
  { N: 16384, P: 8192, k: (2 * 8192 + 5) / 8192 },
  { N: 65536, P: 32768, k: (2 * 32768 + 5) / 32768 },
];

export const ScalingChart: React.FC<{ currentN: number }> = ({ currentN }) => {
  const [bench, setBench] = useState<BenchmarkPoint[] | null>(null);
  const [running, setRunning] = useState(false);

  const handleBenchmark = () => {
    setRunning(true);
    setTimeout(() => {
      const results = runLiveBenchmark([4, 8, 16, 32, 64]);
      setBench(results);
      setRunning(false);
    }, 10);
  };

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
        <div className="header-actions-inline">
          <span className="badge">N = {currentN}</span>
          <button className="btn btn-secondary btn-sm" onClick={handleBenchmark} disabled={running}>
            <Activity size={13} /> {running ? 'Running...' : 'Run Benchmark'}
          </button>
        </div>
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
        <text x={W - padR - 68} y={yAsymptote - 6} fill="#10b981" fontSize="10" fontFamily="'JetBrains Mono', monospace">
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

      {bench && (
        <div className="bench-table">
          <div className="bench-row bench-head">
            <span>Size</span>
            <span>Moves</span>
            <span>Avg P</span>
            <span>Ratio k</span>
            <span>Time</span>
          </div>
          {bench.map((b) => (
            <div key={b.N} className="bench-row">
              <span>{b.N}×{b.N}</span>
              <span>{b.totalMoves.toLocaleString()}</span>
              <span>{b.avgBatchSizeP.toFixed(2)}</span>
              <span className="highlight-cyan">{b.efficiencyRatioK.toFixed(2)}</span>
              <span className="highlight-green">{b.solveTimeMs.toFixed(1)} ms</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
