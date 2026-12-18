import { useMemo, useRef, useState } from 'react';
import {
  Box,
  Cpu,
  Download,
  Grid,
  Play,
  RotateCcw,
  Shuffle,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import {
  RCube,
  SolverStats,
  solveCenters,
} from './engine/rcubeEngine';
import { CubeCanvas } from './components/CubeCanvas';
import { OrientationInspector } from './components/OrientationInspector';
import { ScalingChart } from './components/ScalingChart';

const PRESET_SIZES = [4, 8, 16, 32, 64, 128, 256];

export function App() {
  const [size, setSize] = useState<number>(16);
  const [scrambleCount, setScrambleCount] = useState<number>(60);
  const [viewMode, setViewMode] = useState<'isometric' | 'net'>('isometric');
  const [sliceIdx, setSliceIdx] = useState<number>(0);
  const [version, setVersion] = useState<number>(0);
  const [stats, setStats] = useState<SolverStats | null>(null);

  const cubeRef = useRef<RCube>(new RCube(16));

  const changeSize = (newSize: number) => {
    const clamped = Math.max(2, Math.min(512, newSize));
    cubeRef.current = new RCube(clamped);
    setSize(clamped);
    setSliceIdx((prev) => Math.min(prev, clamped - 1));
    setStats(null);
    setVersion((v) => v + 1);
  };

  const handleScramble = () => {
    const seed = Math.floor(Math.random() * 1_000_000) + 1;
    cubeRef.current.scramble(scrambleCount, seed);
    setStats(null);
    setVersion((v) => v + 1);
  };

  const handleSolve = () => {
    const result = solveCenters(cubeRef.current);
    setStats(result);
    setVersion((v) => v + 1);
  };

  const handleReset = () => {
    cubeRef.current.reset();
    setStats(null);
    setVersion((v) => v + 1);
  };

  const handleTurn = (axis: 'U' | 'R' | 'F', dir: number) => {
    const s = Math.min(sliceIdx, cubeRef.current.N - 1);
    if (axis === 'U') cubeRef.current.turnU(s, dir);
    else if (axis === 'R') cubeRef.current.turnR(s, dir);
    else cubeRef.current.turnF(s, dir);
    setVersion((v) => v + 1);
  };

  const handleExportPng = () => {
    const canvas = document.querySelector('.cube-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `rcube_${size}x${size}_${viewMode}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const cube = cubeRef.current;
  const centersSolved = useMemo(() => cube.areCentersSolved(), [cube, version]);
  const memoryKb = (cube.memoryBytes() / 1024).toFixed(1);
  const theoreticalShift = (3.5 * size * size).toLocaleString(undefined, {
    maximumFractionDigits: 0,
  });

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Box size={22} />
          </div>
          <div>
            <h1>RCube</h1>
            <span className="subtitle">
              Ultra-Large Scale N×N×N Rubik&apos;s Cube Algorithmic Solver (up to 65,536 layers)
            </span>
          </div>
        </div>
        <div className="topbar-badges">
          <span className="pill">
            <Cpu size={14} /> O(1) Face Rotation
          </span>
          <span className="pill">
            <Layers size={14} /> 15-Stage Batch Commutator
          </span>
        </div>
      </header>

      <main className="main-grid">
        {/* Left: Visualizer & Controls */}
        <section className="left-col">
          <div className="panel">
            <div className="panel-header">
              <div className="size-pills">
                {PRESET_SIZES.map((n) => (
                  <button
                    key={n}
                    className={`pill-btn ${size === n ? 'active' : ''}`}
                    onClick={() => changeSize(n)}
                  >
                    {n}×{n}
                  </button>
                ))}
              </div>
              <div className="view-toggle">
                <button
                  className={`pill-btn ${viewMode === 'isometric' ? 'active' : ''}`}
                  onClick={() => setViewMode('isometric')}
                >
                  <Box size={14} /> 3D Iso
                </button>
                <button
                  className={`pill-btn ${viewMode === 'net' ? 'active' : ''}`}
                  onClick={() => setViewMode('net')}
                >
                  <Grid size={14} /> 6-Face Net
                </button>
              </div>
            </div>

            <div className="canvas-wrap">
              <CubeCanvas cube={cube} version={version} viewMode={viewMode} />
            </div>

            <div className="action-bar">
              <div className="action-group">
                <label className="inline-label">
                  Scramble Moves:
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={scrambleCount}
                    onChange={(e) => setScrambleCount(Math.max(1, Number(e.target.value)))}
                    className="num-input"
                  />
                </label>
                <button className="btn btn-secondary" onClick={handleScramble}>
                  <Shuffle size={15} /> Scramble
                </button>
                <button className="btn btn-primary" onClick={handleSolve}>
                  <Play size={15} /> Solve Centers
                </button>
                <button className="btn btn-ghost" onClick={handleReset}>
                  <RotateCcw size={15} /> Reset
                </button>
              </div>
              <button className="btn btn-secondary" onClick={handleExportPng}>
                <Download size={15} /> Export PNG
              </button>
            </div>

            <div className="slice-bar">
              <span className="mini-label">Manual Slice Turn (Slice {sliceIdx}):</span>
              <input
                type="range"
                min={0}
                max={Math.max(0, size - 1)}
                value={sliceIdx}
                onChange={(e) => setSliceIdx(Number(e.target.value))}
                className="slice-slider"
              />
              <div className="slice-btns">
                <button className="btn-xs" onClick={() => handleTurn('U', 1)}>U</button>
                <button className="btn-xs" onClick={() => handleTurn('U', -1)}>U&apos;</button>
                <button className="btn-xs" onClick={() => handleTurn('R', 1)}>R</button>
                <button className="btn-xs" onClick={() => handleTurn('R', -1)}>R&apos;</button>
                <button className="btn-xs" onClick={() => handleTurn('F', 1)}>F</button>
                <button className="btn-xs" onClick={() => handleTurn('F', -1)}>F&apos;</button>
              </div>
            </div>
          </div>

          <OrientationInspector />
        </section>

        {/* Right: Metrics, 15-Stage Log, Scaling */}
        <section className="right-col">
          <div className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-label">Total Pieces (6N²)</span>
              <strong className="kpi-value">{(6 * size * size).toLocaleString()}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Memory Footprint</span>
              <strong className="kpi-value">{memoryKb} KB</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Shift Load (3.5×N²)</span>
              <strong className="kpi-value">{theoreticalShift}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Centers Status</span>
              <strong className={`kpi-value ${centersSolved ? 'highlight-green' : 'highlight-amber'}`}>
                {centersSolved ? 'SOLVED' : 'SCRAMBLED'}
              </strong>
            </div>
          </div>

          {stats && (
            <div className="panel">
              <div className="panel-header">
                <h3>15-Stage Solver Telemetry</h3>
                <span className="badge badge-green">
                  <CheckCircle2 size={13} /> {stats.solveTimeMs.toFixed(2)} ms
                </span>
              </div>

              <div className="telemetry-summary">
                <div>
                  <span>Total Moves</span>
                  <strong>{stats.totalMoves.toLocaleString()}</strong>
                </div>
                <div>
                  <span>Batch Ops</span>
                  <strong>{stats.batchOperations.toLocaleString()}</strong>
                </div>
                <div>
                  <span>Avg Batch P</span>
                  <strong>{stats.avgBatchSizeP.toFixed(2)}</strong>
                </div>
                <div>
                  <span>Efficiency k</span>
                  <strong className="highlight-cyan">{stats.efficiencyRatioK.toFixed(3)}</strong>
                </div>
              </div>

              <div className="stage-list">
                {stats.stages.map((st) => (
                  <div key={st.stageNumber} className="stage-row">
                    <span className="stage-num">#{st.stageNumber}</span>
                    <span className="stage-name">{st.name}</span>
                    <span className="stage-moves">{st.moves} moves</span>
                    <span className="stage-time">{st.durationMs.toFixed(2)} ms</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <ScalingChart currentN={size} />
        </section>
      </main>
    </div>
  );
}

export default App;
