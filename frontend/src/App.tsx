import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Download,
  Grid,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shuffle,
  CheckCircle2,
  Sun,
} from 'lucide-react';
import {
  RCube,
  SolverStats,
  StageFrame,
  solveCentersWithFrames,
} from './engine/rcubeEngine';
import { CubeCanvas } from './components/CubeCanvas';
import { OrientationInspector } from './components/OrientationInspector';
import { ScalingChart } from './components/ScalingChart';

const PRESET_SIZES = [4, 8, 16, 32, 64, 128, 256];

export function App() {
  const [size, setSize] = useState<number>(16);
  const [scrambleCount, setScrambleCount] = useState<number>(60);
  const [viewMode, setViewMode] = useState<'isometric' | 'net'>('isometric');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [sliceIdx, setSliceIdx] = useState<number>(0);
  const [version, setVersion] = useState<number>(0);
  const [stats, setStats] = useState<SolverStats | null>(null);

  // 15-stage playback state
  const [frames, setFrames] = useState<StageFrame[]>([]);
  const [frameIdx, setFrameIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(280);

  const cubeRef = useRef<RCube>(new RCube(16));

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || frames.length === 0) return;
    if (frameIdx >= frames.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const next = frameIdx + 1;
      setFrameIdx(next);
      cubeRef.current = frames[next].cube;
      setVersion((v) => v + 1);
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, frameIdx, frames, speedMs]);

  const changeSize = (newSize: number) => {
    const clamped = Math.max(2, Math.min(512, newSize));
    setIsPlaying(false);
    setFrames([]);
    setFrameIdx(0);
    cubeRef.current = new RCube(clamped);
    setSize(clamped);
    setSliceIdx((prev) => Math.min(prev, clamped - 1));
    setStats(null);
    setVersion((v) => v + 1);
  };

  const handleScramble = () => {
    setIsPlaying(false);
    setFrames([]);
    setFrameIdx(0);
    const seed = Math.floor(Math.random() * 1_000_000) + 1;
    cubeRef.current.scramble(scrambleCount, seed);
    setStats(null);
    setVersion((v) => v + 1);
  };

  const handleSolve = (animated: boolean) => {
    setIsPlaying(false);
    const { stats: result, frames: recorded } = solveCentersWithFrames(cubeRef.current);
    setStats(result);
    if (animated && recorded.length > 1) {
      setFrames(recorded);
      setFrameIdx(0);
      cubeRef.current = recorded[0].cube;
      setIsPlaying(true);
    } else {
      setFrames([]);
      setFrameIdx(0);
    }
    setVersion((v) => v + 1);
  };

  const handleScrubFrame = (idx: number) => {
    if (frames.length === 0) return;
    const clamped = Math.max(0, Math.min(frames.length - 1, idx));
    setIsPlaying(false);
    setFrameIdx(clamped);
    cubeRef.current = frames[clamped].cube;
    setVersion((v) => v + 1);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setFrames([]);
    setFrameIdx(0);
    cubeRef.current.reset();
    setStats(null);
    setVersion((v) => v + 1);
  };

  const handleTurn = (axis: 'U' | 'R' | 'F', dir: number) => {
    setIsPlaying(false);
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
  const maxStageMoves = useMemo(
    () => (stats ? Math.max(1, ...stats.stages.map((s) => s.moves)) : 1),
    [stats]
  );

  return (
    <div className="page-wrapper">
      {/* 56px Frosted-Glass Sticky Header */}
      <header className="sticky-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-icon">
              <Box size={18} />
            </div>
            <div className="brand-text">
              <span className="brand-name">RCUBE</span>
              <span className="eyebrow">O(N²) SOLVER · 65,536 LAYERS</span>
            </div>
          </div>

          <div className="header-controls">
            <div className="segmented-control">
              <button
                className={`seg-btn ${viewMode === 'isometric' ? 'active' : ''}`}
                onClick={() => setViewMode('isometric')}
              >
                <Box size={14} /> 3D Orbit
              </button>
              <button
                className={`seg-btn ${viewMode === 'net' ? 'active' : ''}`}
                onClick={() => setViewMode('net')}
              >
                <Grid size={14} /> 6-Face Net
              </button>
            </div>

            {viewMode === 'isometric' && (
              <button
                className={`theme-toggle ${autoRotate ? 'is-active' : ''}`}
                onClick={() => setAutoRotate((a) => !a)}
                title="Toggle Auto-Orbit"
              >
                <RotateCw size={14} />
                <span>Auto-Orbit</span>
              </button>
            )}

            <button
              className="theme-toggle"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title="Toggle Day/Obsidian Mode (Alt+N)"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === 'dark' ? 'Day Mode' : 'Obsidian'}</span>
              <kbd>Alt+N</kbd>
            </button>

            <button className="btn btn-secondary btn-sm" onClick={handleExportPng}>
              <Download size={14} /> Export PNG
            </button>
          </div>
        </div>
      </header>

      <div className="app-shell">
        <section className="hero-strip">
          <div>
            <h1>Ultra-Large Scale Rubik&apos;s Cube Engine</h1>
            <p className="hero-sub">
              Zero-cost <code>O(1)</code> bit-shift face rotations paired with a 15-stage mass-parallelized batch commutator solver.
            </p>
          </div>
          <div className="hero-status">
            <span className={`status-dot ${centersSolved ? 'ok' : 'warn'}`} />
            <span className="mono-label">
              {size}×{size}×{size} · {centersSolved ? 'CENTERS SOLVED' : 'SCRAMBLED'}
            </span>
          </div>
        </section>

        <main className="main-grid">
          {/* Left Column: Interactive 3D Stage + O(1) Inspector */}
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
                <span className="mono-tag">[ N = {size} ]</span>
              </div>

              <CubeCanvas
                cube={cube}
                version={version}
                viewMode={viewMode}
                theme={theme}
                autoRotate={autoRotate}
              />

              <div className="action-bar">
                <div className="action-group">
                  <label className="inline-label">
                    Scramble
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
                  <button className="btn btn-primary" onClick={() => handleSolve(true)}>
                    <Play size={15} /> Solve Animated
                  </button>
                  <button className="btn btn-secondary" onClick={() => handleSolve(false)}>
                    Instant
                  </button>
                  <button className="btn btn-ghost" onClick={handleReset}>
                    <RotateCcw size={15} /> Reset
                  </button>
                </div>
              </div>

              {frames.length > 1 && (
                <div className="playback-bar">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      if (frameIdx >= frames.length - 1) handleScrubFrame(0);
                      setIsPlaying((p) => !p);
                    }}
                  >
                    {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                    {isPlaying ? 'Pause' : 'Play'}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={frames.length - 1}
                    value={frameIdx}
                    onChange={(e) => handleScrubFrame(Number(e.target.value))}
                    className="slice-slider"
                  />
                  <span className="mono-tag">
                    Stage {frames[frameIdx].stageNumber}/15 · {frames[frameIdx].name}
                  </span>
                  <select
                    className="speed-select"
                    value={speedMs}
                    onChange={(e) => setSpeedMs(Number(e.target.value))}
                  >
                    <option value={600}>0.5×</option>
                    <option value={280}>1×</option>
                    <option value={120}>2×</option>
                    <option value={50}>5×</option>
                  </select>
                </div>
              )}

              <div className="slice-bar">
                <span className="mini-label">Slice Layer {sliceIdx}</span>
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

          {/* Right Column: Bento KPIs, 15-Stage Telemetry, Scaling Chart */}
          <section className="right-col">
            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">TOTAL PIECES (6N²)</span>
                <strong className="kpi-value">{(6 * size * size).toLocaleString()}</strong>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">MEMORY FOOTPRINT</span>
                <strong className="kpi-value">{memoryKb} KB</strong>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">SHIFT LOAD (3.5×N²)</span>
                <strong className="kpi-value">{theoreticalShift}</strong>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">CENTERS STATUS</span>
                <strong className={`kpi-value ${centersSolved ? 'highlight-green' : 'highlight-amber'}`}>
                  {centersSolved ? 'SOLVED' : 'SCRAMBLED'}
                </strong>
              </div>
            </div>

            {stats && (
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h3>15-Stage Solver Telemetry</h3>
                    <p className="muted">Batch Niklas commutator isolation pipeline</p>
                  </div>
                  <span className="badge badge-green">
                    <CheckCircle2 size={13} /> {stats.solveTimeMs.toFixed(2)} ms
                  </span>
                </div>

                <div className="telemetry-summary">
                  <div>
                    <span>TOTAL MOVES</span>
                    <strong>{stats.totalMoves.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span>BATCH OPS</span>
                    <strong>{stats.batchOperations.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span>AVG BATCH P</span>
                    <strong>{stats.avgBatchSizeP.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span>EFFICIENCY k</span>
                    <strong className="highlight-cyan">{stats.efficiencyRatioK.toFixed(3)}</strong>
                  </div>
                </div>

                <div className="stage-list">
                  {stats.stages.map((st) => {
                    const pct = Math.round((st.moves / maxStageMoves) * 100);
                    const isCurrent = frames.length > 0 && frames[frameIdx]?.stageNumber === st.stageNumber;
                    return (
                      <div
                        key={st.stageNumber}
                        className={`stage-row ${isCurrent ? 'is-current' : ''}`}
                        onClick={() => frames.length > 0 && handleScrubFrame(st.stageNumber - 1)}
                      >
                        <span className="stage-num">{String(st.stageNumber).padStart(2, '0')}</span>
                        <span className="stage-name">{st.name}</span>
                        <div className="stage-bar-track">
                          <div className="stage-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="stage-moves">{st.moves}</span>
                        <span className="stage-time">{st.durationMs.toFixed(1)}ms</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <ScalingChart currentN={size} />
          </section>
        </main>
      </div>
    </div>
  );
}

export default App;
