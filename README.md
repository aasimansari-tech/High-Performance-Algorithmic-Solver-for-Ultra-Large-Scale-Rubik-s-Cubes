# RCube: High-Performance Algorithmic Solver for Ultra-Large Scale Rubik's Cubes

[![CI & Pages](https://github.com/aasimansari-tech/RCube-Solver/actions/workflows/ci.yml/badge.svg)](https://github.com/aasimansari-tech/RCube-Solver/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-4d7dff)](https://aasimansari-tech.github.io/RCube-Solver/)

A memory-optimized C++17 computational engine and interactive React/TypeScript web visualizer for modeling and solving $N \times N \times N$ Rubik's Cubes scaling up to $65{,}536 \times 65{,}536$ layers.

## Key Architecture

1. **Zero-Cost Face Rotations ($O(1)$ Complexity)**
   Instead of shifting $N^2$ elements in memory, `Face` stores a 2-bit `orientation` (`0..3` for $0^\circ, 90^\circ, 180^\circ, 270^\circ$) and maps `GetRC(r, c)` in $O(1)$ using bitwise shifts (`<< BS`) and index arithmetic.
2. **15-Stage Mass-Parallelized Batch Commutation**
   Centers are isolated across the 6 faces in 15 stages ($5 + 4 + 3 + 2 + 1$) using batch Niklas commutators that move $P$ matching elements per row concurrently, driving moves-per-piece $k = (2P + 5) / P \to 2.0$ as $N$ scales.
3. **Integrated RGB8.8.8 Visualization**
   - **C++ Engine**: Includes `TinyPngOut` (`engine/include/rcube/tiny_png_out.hpp`) to export compressed RGB8.8.8 PNGs of the 6-face net.
   - **Web Frontend**: Interactive 3D Isometric & 6-Face Net visualizer, live $O(1)$ `GetRC(r, c)` bit-shift inspector, 15-stage solver telemetry, scaling chart, and PNG export.

## Project Structure

```
P2/
├── engine/                     # C++17 RCube core engine, CLI, and unit tests
│   ├── include/rcube/
│   │   ├── face.hpp            # O(1) virtual orientation & bit-shift Face
│   │   ├── cube.hpp            # N x N x N RCube model
│   │   ├── solver.hpp          # 15-stage batch commutator solver
│   │   └── tiny_png_out.hpp    # Dependency-free RGB8.8.8 PNG writer
│   ├── src/
│   │   ├── cube.cpp
│   │   ├── solver.cpp
│   │   └── main.cpp
│   ├── tests/test_rcube.cpp
│   ├── CMakeLists.txt
│   └── Makefile
├── frontend/                   # Vite + React + TypeScript interactive web app
│   └── src/
│       ├── engine/rcubeEngine.ts
│       └── components/
│           ├── CubeCanvas.tsx
│           ├── OrientationInspector.tsx
│           └── ScalingChart.tsx
└── RCube_Project_Specification.pdf
```

## Quick Start

### 1. C++ Engine

```bash
cd engine
cmake -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build
ctest --test-dir build --output-on-failure
./build/rcube_cli --size 32 --scramble 80 --solve --render net.png --json
```

Or with `make`:

```bash
cd engine
make test
./rcube_cli --size 32 --scramble 80 --solve
```

### 2. Web Frontend

```bash
cd frontend
npm install
npm run dev
```
