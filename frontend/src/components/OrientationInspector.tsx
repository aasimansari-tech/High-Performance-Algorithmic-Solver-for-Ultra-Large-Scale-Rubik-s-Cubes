import React, { useState } from 'react';
import { RotateCw } from 'lucide-react';

export const OrientationInspector: React.FC = () => {
  const [orientation, setOrientation] = useState<number>(0);
  const [selected, setSelected] = useState<[number, number]>([0, 1]);

  const N = 4;
  const BS = 2; // 1 << 2 == 4
  const R1 = N - 1;

  const getPhysical = (r: number, c: number, ori: number): { idx: number; expr: string } => {
    switch (ori) {
      case 0:
        return { idx: (r << BS) + c, expr: `(${r} << ${BS}) + ${c}` };
      case 1:
        return { idx: ((R1 - c) << BS) + r, expr: `((${R1} - ${c}) << ${BS}) + ${r}` };
      case 2:
        return { idx: ((R1 - r) << BS) + (R1 - c), expr: `((${R1} - ${r}) << ${BS}) + (${R1} - ${c})` };
      default:
        return { idx: (c << BS) + (R1 - r), expr: `(${c} << ${BS}) + (${R1} - ${r})` };
    }
  };

  const [sr, sc] = selected;
  const mapped = getPhysical(sr, sc, orientation);
  const deg = orientation * 90;

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h3>O(1) Virtual Face Rotation</h3>
          <p className="muted">Zero-copy 2-bit orientation + bit-shift indexing (BS = {BS})</p>
        </div>
        <button
          className="btn btn-secondary"
          onClick={() => setOrientation((o) => (o + 1) & 3)}
        >
          <RotateCw size={15} />
          Rotate CW ({deg}°)
        </button>
      </div>

      <div className="inspector-grid">
        <div>
          <div className="mini-label">Virtual View GetRC(r, c)</div>
          <div className="matrix-4x4">
            {Array.from({ length: N }).map((_, r) =>
              Array.from({ length: N }).map((__, c) => {
                const phys = getPhysical(r, c, orientation).idx;
                const isActive = r === sr && c === sc;
                return (
                  <button
                    key={`${r}-${c}`}
                    className={`cell-btn ${isActive ? 'active' : ''}`}
                    onClick={() => setSelected([r, c])}
                    title={`GetRC(${r}, ${c}) -> data[${phys}]`}
                  >
                    <span className="cell-val">{phys}</span>
                    <span className="cell-coord">
                      ({r},{c})
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="code-box">
          <div className="mini-label">Live Address Translation</div>
          <div className="stat-row">
            <span>orientation</span>
            <code>{orientation} ({deg}°)</code>
          </div>
          <div className="stat-row">
            <span>GetRC({sr}, {sc})</span>
            <code>data[{mapped.expr}]</code>
          </div>
          <div className="stat-row">
            <span>Physical Offset</span>
            <code className="highlight-cyan">data[{mapped.idx}]</code>
          </div>
          <div className="stat-row">
            <span>Elements Shifted</span>
            <code className="highlight-green">0 (O(1))</code>
          </div>
        </div>
      </div>
    </div>
  );
};
