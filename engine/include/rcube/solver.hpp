#pragma once

#include "rcube/cube.hpp"
#include <cstdint>
#include <string>
#include <vector>

namespace rcube {

struct StageReport {
    int stageNumber;
    std::string name;
    uint64_t moves;
    double durationMs;
};

struct SolverStats {
    uint cubeSize = 0;
    uint64_t totalPieces = 0;
    uint64_t centerPieces = 0;
    uint64_t totalMoves = 0;
    uint64_t batchOperations = 0;
    double avgBatchSizeP = 0.0;
    double efficiencyRatioK = 0.0;       // (2P + 5) / P -> approaches 2.0 as P grows
    double theoreticalShiftLoad = 0.0;   // 3.5 * N^2
    double movesPerPiece = 0.0;
    double solveTimeMs = 0.0;
    bool centersSolved = false;
    std::vector<StageReport> stages;
};

/**
 * Mass-Parallelized Batch Commutator Solver for Ultra-Large Rubik's Cubes.
 *
 * Implements the 15-stage color-isolation center-solving algorithm using
 * batch Niklas commutators that move P elements concurrently in a single row,
 * driving moves-per-piece k = (2P + 5) / P asymptotically toward 2.0.
 */
class RCubeSolver {
public:
    static SolverStats solveCenters(RCube& cube);
    static bool areCentersSolved(const RCube& cube);
};

} // namespace rcube
