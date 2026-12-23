export type FaceId = 0 | 1 | 2 | 3 | 4 | 5; // U, F, R, B, L, D

export const FACE_NAMES: Record<FaceId, string> = {
  0: 'U (Top)',
  1: 'F (Front)',
  2: 'R (Right)',
  3: 'B (Back)',
  4: 'L (Left)',
  5: 'D (Bottom)',
};

export const FACE_SHORT: Record<FaceId, string> = {
  0: 'U',
  1: 'F',
  2: 'R',
  3: 'B',
  4: 'L',
  5: 'D',
};

export const FACE_COLORS_HEX: Record<number, string> = {
  0: '#f8fafc', // White
  1: '#22c55e', // Green
  2: '#ef4444', // Red
  3: '#3b82f6', // Blue
  4: '#f97316', // Orange
  5: '#facc15', // Yellow
};

export interface StageReport {
  stageNumber: number;
  name: string;
  moves: number;
  durationMs: number;
}

export interface SolverStats {
  cubeSize: number;
  totalPieces: number;
  centerPieces: number;
  totalMoves: number;
  batchOperations: number;
  avgBatchSizeP: number;
  efficiencyRatioK: number;
  theoreticalShiftLoad: number;
  movesPerPiece: number;
  solveTimeMs: number;
  centersSolved: boolean;
  stages: StageReport[];
}

/**
 * O(1) Face with 2-bit virtual orientation (0..3) and bit-shift row stride (<< BS).
 */
export class Face {
  readonly N: number;
  readonly R1: number;
  readonly BS: number;
  orientation: number = 0; // 0: 0°, 1: 90° CW, 2: 180°, 3: 270° CW
  readonly data: Uint8Array;

  constructor(size: number, initialColor: number) {
    this.N = size;
    this.R1 = size - 1;
    let bs = 0;
    while ((1 << bs) < size) bs++;
    this.BS = bs;
    const stride = 1 << bs;
    this.data = new Uint8Array(stride * size);
    this.data.fill(initialColor);
  }

  getRC(r: number, c: number): number {
    switch (this.orientation) {
      case 0: return this.data[(r << this.BS) + c];
      case 1: return this.data[((this.R1 - c) << this.BS) + r];
      case 2: return this.data[((this.R1 - r) << this.BS) + (this.R1 - c)];
      case 3: return this.data[(c << this.BS) + (this.R1 - r)];
      default: return 0;
    }
  }

  setRC(r: number, c: number, val: number): void {
    switch (this.orientation) {
      case 0: this.data[(r << this.BS) + c] = val; break;
      case 1: this.data[((this.R1 - c) << this.BS) + r] = val; break;
      case 2: this.data[((this.R1 - r) << this.BS) + (this.R1 - c)] = val; break;
      case 3: this.data[(c << this.BS) + (this.R1 - r)] = val; break;
    }
  }

  physicalIndex(r: number, c: number): number {
    switch (this.orientation) {
      case 0: return (r << this.BS) + c;
      case 1: return ((this.R1 - c) << this.BS) + r;
      case 2: return ((this.R1 - r) << this.BS) + (this.R1 - c);
      case 3: return (c << this.BS) + (this.R1 - r);
      default: return 0;
    }
  }

  rotateCW(): void { this.orientation = (this.orientation + 1) & 3; }
  rotateCCW(): void { this.orientation = (this.orientation + 3) & 3; }
  rotate180(): void { this.orientation = (this.orientation + 2) & 3; }

  fill(color: number): void {
    this.data.fill(color);
    this.orientation = 0;
  }
}

export class RCube {
  readonly N: number;
  readonly faces: [Face, Face, Face, Face, Face, Face];
  moveCount = 0;
  private buf1: Uint8Array;
  private buf2: Uint8Array;
  private buf3: Uint8Array;
  private buf4: Uint8Array;

  constructor(size: number) {
    this.N = size;
    this.faces = [
      new Face(size, 0),
      new Face(size, 1),
      new Face(size, 2),
      new Face(size, 3),
      new Face(size, 4),
      new Face(size, 5),
    ];
    this.buf1 = new Uint8Array(size);
    this.buf2 = new Uint8Array(size);
    this.buf3 = new Uint8Array(size);
    this.buf4 = new Uint8Array(size);
  }

  reset(): void {
    for (let i = 0; i < 6; i++) this.faces[i].fill(i);
    this.moveCount = 0;
  }

  turnU(slice: number, dir: number): void {
    const turns = ((dir % 4) + 4) % 4;
    if (turns === 0) return;
    this.moveCount++;
    if (slice === 0) {
      if (turns === 1) this.faces[0].rotateCW();
      else if (turns === 2) this.faces[0].rotate180();
      else this.faces[0].rotateCCW();
    }
    if (slice === this.N - 1) {
      if (turns === 1) this.faces[5].rotateCCW();
      else if (turns === 2) this.faces[5].rotate180();
      else this.faces[5].rotateCW();
    }
    if (this.N === 1) return;

    for (let c = 0; c < this.N; c++) {
      this.buf1[c] = this.faces[1].getRC(slice, c);
      this.buf2[c] = this.faces[4].getRC(slice, c);
      this.buf3[c] = this.faces[3].getRC(slice, c);
      this.buf4[c] = this.faces[2].getRC(slice, c);
    }

    if (turns === 1) {
      for (let c = 0; c < this.N; c++) {
        this.faces[4].setRC(slice, c, this.buf1[c]);
        this.faces[3].setRC(slice, c, this.buf2[c]);
        this.faces[2].setRC(slice, c, this.buf3[c]);
        this.faces[1].setRC(slice, c, this.buf4[c]);
      }
    } else if (turns === 2) {
      for (let c = 0; c < this.N; c++) {
        this.faces[3].setRC(slice, c, this.buf1[c]);
        this.faces[2].setRC(slice, c, this.buf2[c]);
        this.faces[1].setRC(slice, c, this.buf3[c]);
        this.faces[4].setRC(slice, c, this.buf4[c]);
      }
    } else {
      for (let c = 0; c < this.N; c++) {
        this.faces[2].setRC(slice, c, this.buf1[c]);
        this.faces[3].setRC(slice, c, this.buf4[c]);
        this.faces[4].setRC(slice, c, this.buf3[c]);
        this.faces[1].setRC(slice, c, this.buf2[c]);
      }
    }
  }

  turnR(slice: number, dir: number): void {
    const turns = ((dir % 4) + 4) % 4;
    if (turns === 0) return;
    this.moveCount++;
    if (slice === 0) {
      if (turns === 1) this.faces[2].rotateCW();
      else if (turns === 2) this.faces[2].rotate180();
      else this.faces[2].rotateCCW();
    }
    if (slice === this.N - 1) {
      if (turns === 1) this.faces[4].rotateCCW();
      else if (turns === 2) this.faces[4].rotate180();
      else this.faces[4].rotateCW();
    }
    if (this.N === 1) return;

    const col = this.N - 1 - slice;
    for (let r = 0; r < this.N; r++) {
      this.buf1[r] = this.faces[1].getRC(r, col);
      this.buf2[r] = this.faces[0].getRC(r, col);
      this.buf3[r] = this.faces[3].getRC(this.N - 1 - r, slice);
      this.buf4[r] = this.faces[5].getRC(r, col);
    }

    if (turns === 1) {
      for (let r = 0; r < this.N; r++) {
        this.faces[0].setRC(r, col, this.buf1[r]);
        this.faces[3].setRC(this.N - 1 - r, slice, this.buf2[r]);
        this.faces[5].setRC(r, col, this.buf3[r]);
        this.faces[1].setRC(r, col, this.buf4[r]);
      }
    } else if (turns === 2) {
      for (let r = 0; r < this.N; r++) {
        this.faces[3].setRC(this.N - 1 - r, slice, this.buf1[r]);
        this.faces[5].setRC(r, col, this.buf2[r]);
        this.faces[1].setRC(r, col, this.buf3[r]);
        this.faces[0].setRC(r, col, this.buf4[r]);
      }
    } else {
      for (let r = 0; r < this.N; r++) {
        this.faces[5].setRC(r, col, this.buf1[r]);
        this.faces[3].setRC(this.N - 1 - r, slice, this.buf4[r]);
        this.faces[0].setRC(r, col, this.buf3[r]);
        this.faces[1].setRC(r, col, this.buf2[r]);
      }
    }
  }

  turnF(slice: number, dir: number): void {
    const turns = ((dir % 4) + 4) % 4;
    if (turns === 0) return;
    this.moveCount++;
    if (slice === 0) {
      if (turns === 1) this.faces[1].rotateCW();
      else if (turns === 2) this.faces[1].rotate180();
      else this.faces[1].rotateCCW();
    }
    if (slice === this.N - 1) {
      if (turns === 1) this.faces[3].rotateCCW();
      else if (turns === 2) this.faces[3].rotate180();
      else this.faces[3].rotateCW();
    }
    if (this.N === 1) return;

    const opp = this.N - 1 - slice;
    for (let i = 0; i < this.N; i++) {
      this.buf1[i] = this.faces[0].getRC(opp, i);
      this.buf2[i] = this.faces[2].getRC(i, slice);
      this.buf3[i] = this.faces[5].getRC(slice, this.N - 1 - i);
      this.buf4[i] = this.faces[4].getRC(this.N - 1 - i, opp);
    }

    if (turns === 1) {
      for (let i = 0; i < this.N; i++) {
        this.faces[2].setRC(i, slice, this.buf1[i]);
        this.faces[5].setRC(slice, this.N - 1 - i, this.buf2[i]);
        this.faces[4].setRC(this.N - 1 - i, opp, this.buf3[i]);
        this.faces[0].setRC(opp, i, this.buf4[i]);
      }
    } else if (turns === 2) {
      for (let i = 0; i < this.N; i++) {
        this.faces[5].setRC(slice, this.N - 1 - i, this.buf1[i]);
        this.faces[4].setRC(this.N - 1 - i, opp, this.buf2[i]);
        this.faces[0].setRC(opp, i, this.buf3[i]);
        this.faces[2].setRC(i, slice, this.buf4[i]);
      }
    } else {
      for (let i = 0; i < this.N; i++) {
        this.faces[4].setRC(this.N - 1 - i, opp, this.buf1[i]);
        this.faces[5].setRC(slice, this.N - 1 - i, this.buf4[i]);
        this.faces[2].setRC(i, slice, this.buf3[i]);
        this.faces[0].setRC(opp, i, this.buf2[i]);
      }
    }
  }

  scramble(numMoves: number, seed = 42): void {
    let s = seed >>> 0;
    const nextRand = () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s;
    };
    const dirs = [1, -1, 2];
    for (let i = 0; i < numMoves; i++) {
      const axis = nextRand() % 3;
      const slice = nextRand() % this.N;
      const dir = dirs[nextRand() % 3];
      if (axis === 0) this.turnU(slice, dir);
      else if (axis === 1) this.turnR(slice, dir);
      else this.turnF(slice, dir);
    }
  }

  areCentersSolved(): boolean {
    if (this.N <= 2) return true;
    for (let f = 0; f < 6; f++) {
      const face = this.faces[f];
      const target = face.getRC(1, 1);
      for (let r = 1; r < this.N - 1; r++) {
        for (let c = 1; c < this.N - 1; c++) {
          if (face.getRC(r, c) !== target) return false;
        }
      }
    }
    return true;
  }

  memoryBytes(): number {
    return this.faces.reduce((acc, f) => acc + f.data.byteLength, 0);
  }
}

function rotateWholeCubeY(cube: RCube, dir: number): void {
  const n = cube.N;
  const savedMoves = cube.moveCount;
  for (let s = 0; s < n; s++) cube.turnU(s, dir);
  cube.moveCount = savedMoves;
}

function rotateWholeCubeX(cube: RCube, dir: number): void {
  const n = cube.N;
  const savedMoves = cube.moveCount;
  for (let s = 0; s < n; s++) cube.turnR(s, dir);
  cube.moveCount = savedMoves;
}

function rotateWholeCubeZ(cube: RCube, dir: number): void {
  const n = cube.N;
  const savedMoves = cube.moveCount;
  for (let s = 0; s < n; s++) cube.turnF(s, dir);
  cube.moveCount = savedMoves;
}

export function solveCenters(cube: RCube): SolverStats {
  const t0 = performance.now();
  const N = cube.N;
  const totalPieces = 6 * N * N;
  const centerPieces = N > 2 ? 6 * (N - 2) * (N - 2) : 0;
  const theoreticalShiftLoad = 3.5 * N * N;

  if (N <= 2) {
    return {
      cubeSize: N,
      totalPieces,
      centerPieces,
      totalMoves: 0,
      batchOperations: 0,
      avgBatchSizeP: 1,
      efficiencyRatioK: 7,
      theoreticalShiftLoad,
      movesPerPiece: 0,
      solveTimeMs: 0,
      centersSolved: true,
      stages: [],
    };
  }

  let batchOps = 0;
  let totalBatchElements = 0;
  const initialMoves = cube.moveCount;
  const stages: StageReport[] = [];

  const transferFtoU = (targetColor: number) => {
    let movedAny = false;
    do {
      movedAny = false;
      for (let fRot = 0; fRot < 4; fRot++) {
        for (let uRot = 0; uRot < 4; uRot++) {
          for (let r = 1; r < N - 1; r++) {
            const cols: number[] = [];
            for (let c = 1; c < N - 1; c++) {
              if (c === N - 1 - r) continue;
              if (cube.faces[1].getRC(r, c) === targetColor && cube.faces[0].getRC(r, c) !== targetColor) {
                cols.push(c);
              }
            }
            if (cols.length > 0) {
              movedAny = true;
              batchOps++;
              totalBatchElements += cols.length;
              for (const c of cols) cube.turnR(N - 1 - c, 1);
              cube.turnU(0, 1);
              cube.turnR(r, 1);
              cube.turnU(0, -1);
              for (const c of cols) cube.turnR(N - 1 - c, -1);
              cube.turnU(0, 1);
              cube.turnR(r, -1);
              cube.turnU(0, -1);
            }
          }
          cube.turnU(0, 1);
        }
        cube.turnF(0, 1);
      }
    } while (movedAny);
  };

  const transferDtoU = (targetColor: number) => {
    let movedAny = false;
    do {
      movedAny = false;
      for (let dRot = 0; dRot < 4; dRot++) {
        for (let uRot = 0; uRot < 4; uRot++) {
          for (let r = 1; r < N - 1; r++) {
            const cols: number[] = [];
            for (let c = 1; c < N - 1; c++) {
              if (c === N - 1 - r) continue;
              if (cube.faces[5].getRC(r, c) === targetColor && cube.faces[0].getRC(r, c) !== targetColor) {
                cols.push(c);
              }
            }
            if (cols.length > 0) {
              movedAny = true;
              batchOps++;
              totalBatchElements += cols.length;
              for (const c of cols) cube.turnR(N - 1 - c, 2);
              cube.turnU(0, 1);
              cube.turnR(r, 1);
              cube.turnU(0, -1);
              for (const c of cols) cube.turnR(N - 1 - c, 2);
              cube.turnU(0, 1);
              cube.turnR(r, -1);
              cube.turnU(0, -1);
            }
          }
          cube.turnU(0, 1);
        }
        cube.turnU(N - 1, 1);
      }
    } while (movedAny);
  };

  for (let idx = 0; idx < 15; idx++) {
    stages.push({ stageNumber: idx + 1, name: '', moves: 0, durationMs: 0 });
  }

  const runStage = (stageNumber: number, name: string, fn: () => void) => {
    const sStart = performance.now();
    const mBefore = cube.moveCount;
    fn();
    const entry = stages[stageNumber - 1];
    entry.name = name;
    entry.moves += cube.moveCount - mBefore;
    entry.durationMs += performance.now() - sStart;
  };

  for (let pass = 0; pass < 3 && !cube.areCentersSolved(); pass++) {
    // Stages 1-5: Solve U (color 0) from F, R, B, L, D
    runStage(1, 'Isolate U <- F', () => transferFtoU(0));
    runStage(2, 'Isolate U <- R', () => { rotateWholeCubeY(cube, 1); transferFtoU(0); });
    runStage(3, 'Isolate U <- B', () => { rotateWholeCubeY(cube, 1); transferFtoU(0); });
    runStage(4, 'Isolate U <- L', () => { rotateWholeCubeY(cube, 1); transferFtoU(0); });
    runStage(5, 'Isolate U <- D', () => { rotateWholeCubeY(cube, 1); transferDtoU(0); });

    // Stages 6-9: Solve F (color 1) from R, B, L, D (bring F -> U via X +1)
    rotateWholeCubeX(cube, 1);
    runStage(6, 'Isolate F <- D', () => transferFtoU(1));
    runStage(7, 'Isolate F <- R', () => { rotateWholeCubeY(cube, 1); transferFtoU(1); });
    runStage(8, 'Isolate F <- L', () => { rotateWholeCubeY(cube, 2); transferFtoU(1); });
    runStage(9, 'Isolate F <- B', () => { rotateWholeCubeY(cube, 1); transferDtoU(1); });
    rotateWholeCubeX(cube, -1);

    // Stages 10-12: Solve R (color 2) from B, L, D (bring R -> U via Z -1)
    rotateWholeCubeZ(cube, -1);
    runStage(10, 'Isolate R <- D', () => { rotateWholeCubeY(cube, 1); transferFtoU(2); });
    runStage(11, 'Isolate R <- B', () => { rotateWholeCubeY(cube, 1); transferFtoU(2); });
    runStage(12, 'Isolate R <- L', () => { rotateWholeCubeY(cube, 2); transferDtoU(2); });
    rotateWholeCubeZ(cube, 1);

    // Stages 13-14: Solve B (color 3) from L, D (bring B -> U via X -1)
    rotateWholeCubeX(cube, -1);
    runStage(13, 'Isolate B <- L', () => { rotateWholeCubeY(cube, -1); transferFtoU(3); rotateWholeCubeY(cube, 1); });
    runStage(14, 'Isolate B <- D', () => { rotateWholeCubeY(cube, 2); transferFtoU(3); rotateWholeCubeY(cube, 2); });
    rotateWholeCubeX(cube, 1);

    // Stage 15: Solve L (color 4) from D (bring L -> U via Z +1)
    rotateWholeCubeZ(cube, 1);
    runStage(15, 'Isolate L <- D', () => { rotateWholeCubeY(cube, -1); transferFtoU(4); rotateWholeCubeY(cube, 1); });
    rotateWholeCubeZ(cube, -1);
  }

  const totalMoves = cube.moveCount - initialMoves;
  const avgBatchSizeP = batchOps > 0 ? totalBatchElements / batchOps : 1;
  const efficiencyRatioK = (2 * avgBatchSizeP + 5) / avgBatchSizeP;

  return {
    cubeSize: N,
    totalPieces,
    centerPieces,
    totalMoves,
    batchOperations: batchOps,
    avgBatchSizeP,
    efficiencyRatioK,
    theoreticalShiftLoad,
    movesPerPiece: centerPieces > 0 ? totalMoves / centerPieces : 0,
    solveTimeMs: performance.now() - t0,
    centersSolved: cube.areCentersSolved(),
    stages,
  };
}

export interface StageFrame {
  stageNumber: number;
  name: string;
  cube: RCube;
  moves: number;
  durationMs: number;
}

export interface BenchmarkPoint {
  N: number;
  totalMoves: number;
  avgBatchSizeP: number;
  efficiencyRatioK: number;
  solveTimeMs: number;
  centersSolved: boolean;
}

export function cloneCube(src: RCube): RCube {
  const copy = new RCube(src.N);
  copy.moveCount = src.moveCount;
  for (let f = 0; f < 6; f++) {
    copy.faces[f].orientation = src.faces[f].orientation;
    copy.faces[f].data.set(src.faces[f].data);
  }
  return copy;
}

export function solveCentersWithFrames(cube: RCube): { stats: SolverStats; frames: StageFrame[] } {
  const t0 = performance.now();
  const N = cube.N;
  const totalPieces = 6 * N * N;
  const centerPieces = N > 2 ? 6 * (N - 2) * (N - 2) : 0;
  const theoreticalShiftLoad = 3.5 * N * N;

  if (N <= 2 || N > 128) {
    const stats = solveCenters(cube);
    return {
      stats,
      frames: [{ stageNumber: 15, name: 'Solved', cube: cloneCube(cube), moves: stats.totalMoves, durationMs: stats.solveTimeMs }],
    };
  }

  let batchOps = 0;
  let totalBatchElements = 0;
  const initialMoves = cube.moveCount;
  const stages: StageReport[] = [];
  const frames: StageFrame[] = [];

  for (let idx = 0; idx < 15; idx++) {
    stages.push({ stageNumber: idx + 1, name: '', moves: 0, durationMs: 0 });
  }

  const transferFtoU = (targetColor: number) => {
    let movedAny = false;
    do {
      movedAny = false;
      for (let fRot = 0; fRot < 4; fRot++) {
        for (let uRot = 0; uRot < 4; uRot++) {
          for (let r = 1; r < N - 1; r++) {
            const cols: number[] = [];
            for (let c = 1; c < N - 1; c++) {
              if (c === N - 1 - r) continue;
              if (cube.faces[1].getRC(r, c) === targetColor && cube.faces[0].getRC(r, c) !== targetColor) {
                cols.push(c);
              }
            }
            if (cols.length > 0) {
              movedAny = true;
              batchOps++;
              totalBatchElements += cols.length;
              for (const c of cols) cube.turnR(N - 1 - c, 1);
              cube.turnU(0, 1);
              cube.turnR(r, 1);
              cube.turnU(0, -1);
              for (const c of cols) cube.turnR(N - 1 - c, -1);
              cube.turnU(0, 1);
              cube.turnR(r, -1);
              cube.turnU(0, -1);
            }
          }
          cube.turnU(0, 1);
        }
        cube.turnF(0, 1);
      }
    } while (movedAny);
  };

  const transferDtoU = (targetColor: number) => {
    let movedAny = false;
    do {
      movedAny = false;
      for (let dRot = 0; dRot < 4; dRot++) {
        for (let uRot = 0; uRot < 4; uRot++) {
          for (let r = 1; r < N - 1; r++) {
            const cols: number[] = [];
            for (let c = 1; c < N - 1; c++) {
              if (c === N - 1 - r) continue;
              if (cube.faces[5].getRC(r, c) === targetColor && cube.faces[0].getRC(r, c) !== targetColor) {
                cols.push(c);
              }
            }
            if (cols.length > 0) {
              movedAny = true;
              batchOps++;
              totalBatchElements += cols.length;
              for (const c of cols) cube.turnR(N - 1 - c, 2);
              cube.turnU(0, 1);
              cube.turnR(r, 1);
              cube.turnU(0, -1);
              for (const c of cols) cube.turnR(N - 1 - c, 2);
              cube.turnU(0, 1);
              cube.turnR(r, -1);
              cube.turnU(0, -1);
            }
          }
          cube.turnU(0, 1);
        }
        cube.turnU(N - 1, 1);
      }
    } while (movedAny);
  };

  const runStage = (stageNumber: number, name: string, fn: () => void, homeRestore?: (snap: RCube) => void) => {
    const sStart = performance.now();
    const mBefore = cube.moveCount;
    fn();
    const dur = performance.now() - sStart;
    const moves = cube.moveCount - mBefore;
    const entry = stages[stageNumber - 1];
    entry.name = name;
    entry.moves += moves;
    entry.durationMs += dur;

    const snap = cloneCube(cube);
    if (homeRestore) homeRestore(snap);
    frames[stageNumber - 1] = {
      stageNumber,
      name,
      cube: snap,
      moves: entry.moves,
      durationMs: entry.durationMs,
    };
  };

  for (let pass = 0; pass < 3 && !cube.areCentersSolved(); pass++) {
    runStage(1, 'Isolate U <- F', () => transferFtoU(0));
    runStage(2, 'Isolate U <- R', () => { rotateWholeCubeY(cube, 1); transferFtoU(0); });
    runStage(3, 'Isolate U <- B', () => { rotateWholeCubeY(cube, 1); transferFtoU(0); });
    runStage(4, 'Isolate U <- L', () => { rotateWholeCubeY(cube, 1); transferFtoU(0); });
    runStage(5, 'Isolate U <- D', () => { rotateWholeCubeY(cube, 1); transferDtoU(0); });

    rotateWholeCubeX(cube, 1);
    runStage(6, 'Isolate F <- D', () => transferFtoU(1), (s) => rotateWholeCubeX(s, -1));
    runStage(7, 'Isolate F <- R', () => { rotateWholeCubeY(cube, 1); transferFtoU(1); }, (s) => { rotateWholeCubeY(s, -1); rotateWholeCubeX(s, -1); });
    runStage(8, 'Isolate F <- L', () => { rotateWholeCubeY(cube, 2); transferFtoU(1); }, (s) => { rotateWholeCubeY(s, 1); rotateWholeCubeX(s, -1); });
    runStage(9, 'Isolate F <- B', () => { rotateWholeCubeY(cube, 1); transferDtoU(1); }, (s) => rotateWholeCubeX(s, -1));
    rotateWholeCubeX(cube, -1);

    rotateWholeCubeZ(cube, -1);
    runStage(10, 'Isolate R <- D', () => { rotateWholeCubeY(cube, 1); transferFtoU(2); }, (s) => { rotateWholeCubeY(s, -1); rotateWholeCubeZ(s, 1); });
    runStage(11, 'Isolate R <- B', () => { rotateWholeCubeY(cube, 1); transferFtoU(2); }, (s) => { rotateWholeCubeY(s, 2); rotateWholeCubeZ(s, 1); });
    runStage(12, 'Isolate R <- L', () => { rotateWholeCubeY(cube, 2); transferDtoU(2); }, (s) => rotateWholeCubeZ(s, 1));
    rotateWholeCubeZ(cube, 1);

    rotateWholeCubeX(cube, -1);
    runStage(13, 'Isolate B <- L', () => { rotateWholeCubeY(cube, -1); transferFtoU(3); rotateWholeCubeY(cube, 1); }, (s) => rotateWholeCubeX(s, 1));
    runStage(14, 'Isolate B <- D', () => { rotateWholeCubeY(cube, 2); transferFtoU(3); rotateWholeCubeY(cube, 2); }, (s) => rotateWholeCubeX(s, 1));
    rotateWholeCubeX(cube, 1);

    rotateWholeCubeZ(cube, 1);
    runStage(15, 'Isolate L <- D', () => { rotateWholeCubeY(cube, -1); transferFtoU(4); rotateWholeCubeY(cube, 1); }, (s) => rotateWholeCubeZ(s, -1));
    rotateWholeCubeZ(cube, -1);
  }

  const totalMoves = cube.moveCount - initialMoves;
  const avgBatchSizeP = batchOps > 0 ? totalBatchElements / batchOps : 1;
  const efficiencyRatioK = (2 * avgBatchSizeP + 5) / avgBatchSizeP;

  return {
    stats: {
      cubeSize: N,
      totalPieces,
      centerPieces,
      totalMoves,
      batchOperations: batchOps,
      avgBatchSizeP,
      efficiencyRatioK,
      theoreticalShiftLoad,
      movesPerPiece: centerPieces > 0 ? totalMoves / centerPieces : 0,
      solveTimeMs: performance.now() - t0,
      centersSolved: cube.areCentersSolved(),
      stages,
    },
    frames,
  };
}

export function runLiveBenchmark(sizes: number[] = [4, 8, 16, 32, 64]): BenchmarkPoint[] {
  return sizes.map((n) => {
    const c = new RCube(n);
    c.scramble(40, 100 + n);
    const s = solveCenters(c);
    return {
      N: n,
      totalMoves: s.totalMoves,
      avgBatchSizeP: s.avgBatchSizeP,
      efficiencyRatioK: s.efficiencyRatioK,
      solveTimeMs: s.solveTimeMs,
      centersSolved: s.centersSolved,
    };
  });
}
