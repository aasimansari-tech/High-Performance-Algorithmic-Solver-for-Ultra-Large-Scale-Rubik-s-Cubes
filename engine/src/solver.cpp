#include "rcube/solver.hpp"

#include <chrono>
#include <vector>

namespace rcube {

namespace {

void rotateWholeCubeY(RCube& cube, int8_t dir) {
    const uint n = cube.size();
    const uint64_t savedMoves = cube.moveCount();
    for (uint s = 0; s < n; ++s) cube.turnU(s, dir);
    // Whole-cube reorientations are coordinate frame shifts, not algorithmic moves
    (void)savedMoves;
}

void rotateWholeCubeX(RCube& cube, int8_t dir) {
    const uint n = cube.size();
    for (uint s = 0; s < n; ++s) cube.turnR(s, dir);
}

void rotateWholeCubeZ(RCube& cube, int8_t dir) {
    const uint n = cube.size();
    for (uint s = 0; s < n; ++s) cube.turnF(s, dir);
}

void transferFtoU(RCube& cube,
                  byte targetColor,
                  uint64_t& batchOps,
                  uint64_t& totalBatchElements) {
    const uint N = cube.size();
    bool movedAny = false;
    do {
        movedAny = false;
        for (int fRot = 0; fRot < 4; ++fRot) {
            for (int uRot = 0; uRot < 4; ++uRot) {
                for (uint r = 1; r < N - 1u; ++r) {
                    std::vector<uint> cols;
                    for (uint c = 1; c < N - 1u; ++c) {
                        if (c == N - 1u - r) continue;
                        if (cube.face(FaceId::F).GetRC(r, c) == targetColor &&
                            cube.face(FaceId::U).GetRC(r, c) != targetColor) {
                            cols.push_back(c);
                        }
                    }
                    if (!cols.empty()) {
                        movedAny = true;
                        ++batchOps;
                        totalBatchElements += cols.size();
                        for (uint c : cols) cube.turnR(N - 1u - c, 1);
                        cube.turnU(0, 1);
                        cube.turnR(r, 1);
                        cube.turnU(0, -1);
                        for (uint c : cols) cube.turnR(N - 1u - c, -1);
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
}

void transferDtoU(RCube& cube,
                  byte targetColor,
                  uint64_t& batchOps,
                  uint64_t& totalBatchElements) {
    const uint N = cube.size();
    bool movedAny = false;
    do {
        movedAny = false;
        for (int dRot = 0; dRot < 4; ++dRot) {
            for (int uRot = 0; uRot < 4; ++uRot) {
                for (uint r = 1; r < N - 1u; ++r) {
                    std::vector<uint> cols;
                    for (uint c = 1; c < N - 1u; ++c) {
                        if (c == N - 1u - r) continue;
                        if (cube.face(FaceId::D).GetRC(r, c) == targetColor &&
                            cube.face(FaceId::U).GetRC(r, c) != targetColor) {
                            cols.push_back(c);
                        }
                    }
                    if (!cols.empty()) {
                        movedAny = true;
                        ++batchOps;
                        totalBatchElements += cols.size();
                        for (uint c : cols) cube.turnR(N - 1u - c, 2);
                        cube.turnU(0, 1);
                        cube.turnR(r, 1);
                        cube.turnU(0, -1);
                        for (uint c : cols) cube.turnR(N - 1u - c, 2);
                        cube.turnU(0, 1);
                        cube.turnR(r, -1);
                        cube.turnU(0, -1);
                    }
                }
                cube.turnU(0, 1);
            }
            cube.turnU(N - 1u, 1);
        }
    } while (movedAny);
}

} // namespace

bool RCubeSolver::areCentersSolved(const RCube& cube) {
    const uint N = cube.size();
    if (N <= 2) return cube.isSolved();
    for (uint8_t f = 0; f < 6; ++f) {
        const Face& face = cube.face(static_cast<FaceId>(f));
        const byte centerColor = face.GetRC(1, 1);
        for (uint r = 1; r < N - 1u; ++r) {
            for (uint c = 1; c < N - 1u; ++c) {
                if (face.GetRC(r, c) != centerColor) {
                    return false;
                }
            }
        }
    }
    return true;
}

SolverStats RCubeSolver::solveCenters(RCube& cube) {
    const auto tStart = std::chrono::steady_clock::now();
    const uint N = cube.size();

    SolverStats stats;
    stats.cubeSize = N;
    stats.totalPieces = 6ULL * N * N;
    stats.centerPieces = (N > 2) ? 6ULL * (N - 2ULL) * (N - 2ULL) : 0ULL;
    stats.theoreticalShiftLoad = 3.5 * static_cast<double>(N) * static_cast<double>(N);

    if (N <= 2) {
        stats.centersSolved = cube.isSolved();
        return stats;
    }

    uint64_t batchOps = 0;
    uint64_t totalBatchElements = 0;
    const uint64_t initialMoves = cube.moveCount();

    stats.stages.resize(15);
    for (int i = 0; i < 15; ++i) {
        stats.stages[i].stageNumber = i + 1;
        stats.stages[i].moves = 0;
        stats.stages[i].durationMs = 0.0;
    }

    auto runStage = [&](int stageNumber, const char* name, auto&& fn) {
        const auto sStart = std::chrono::steady_clock::now();
        const uint64_t mBefore = cube.moveCount();
        fn();
        const auto sEnd = std::chrono::steady_clock::now();
        auto& entry = stats.stages[stageNumber - 1];
        entry.name = name;
        entry.moves += cube.moveCount() - mBefore;
        entry.durationMs += std::chrono::duration<double, std::milli>(sEnd - sStart).count();
    };

    for (int pass = 0; pass < 3 && !areCentersSolved(cube); ++pass) {
        runStage(1, "Isolate U <- F", [&]() { transferFtoU(cube, 0, batchOps, totalBatchElements); });
        runStage(2, "Isolate U <- R", [&]() { rotateWholeCubeY(cube, 1); transferFtoU(cube, 0, batchOps, totalBatchElements); });
        runStage(3, "Isolate U <- B", [&]() { rotateWholeCubeY(cube, 1); transferFtoU(cube, 0, batchOps, totalBatchElements); });
        runStage(4, "Isolate U <- L", [&]() { rotateWholeCubeY(cube, 1); transferFtoU(cube, 0, batchOps, totalBatchElements); });
        runStage(5, "Isolate U <- D", [&]() { rotateWholeCubeY(cube, 1); transferDtoU(cube, 0, batchOps, totalBatchElements); });

        rotateWholeCubeX(cube, 1);
        runStage(6, "Isolate F <- D", [&]() { transferFtoU(cube, 1, batchOps, totalBatchElements); });
        runStage(7, "Isolate F <- R", [&]() { rotateWholeCubeY(cube, 1); transferFtoU(cube, 1, batchOps, totalBatchElements); });
        runStage(8, "Isolate F <- L", [&]() { rotateWholeCubeY(cube, 2); transferFtoU(cube, 1, batchOps, totalBatchElements); });
        runStage(9, "Isolate F <- B", [&]() { rotateWholeCubeY(cube, 1); transferDtoU(cube, 1, batchOps, totalBatchElements); });
        rotateWholeCubeX(cube, -1);

        rotateWholeCubeZ(cube, -1);
        runStage(10, "Isolate R <- D", [&]() { rotateWholeCubeY(cube, 1); transferFtoU(cube, 2, batchOps, totalBatchElements); });
        runStage(11, "Isolate R <- B", [&]() { rotateWholeCubeY(cube, 1); transferFtoU(cube, 2, batchOps, totalBatchElements); });
        runStage(12, "Isolate R <- L", [&]() { rotateWholeCubeY(cube, 2); transferDtoU(cube, 2, batchOps, totalBatchElements); });
        rotateWholeCubeZ(cube, 1);

        rotateWholeCubeX(cube, -1);
        runStage(13, "Isolate B <- L", [&]() {
            rotateWholeCubeY(cube, -1);
            transferFtoU(cube, 3, batchOps, totalBatchElements);
            rotateWholeCubeY(cube, 1);
        });
        runStage(14, "Isolate B <- D", [&]() {
            rotateWholeCubeY(cube, 2);
            transferFtoU(cube, 3, batchOps, totalBatchElements);
            rotateWholeCubeY(cube, 2);
        });
        rotateWholeCubeX(cube, 1);

        rotateWholeCubeZ(cube, 1);
        runStage(15, "Isolate L <- D", [&]() {
            rotateWholeCubeY(cube, -1);
            transferFtoU(cube, 4, batchOps, totalBatchElements);
            rotateWholeCubeY(cube, 1);
        });
        rotateWholeCubeZ(cube, -1);
    }

    const auto tEnd = std::chrono::steady_clock::now();
    stats.totalMoves = cube.moveCount() - initialMoves;
    stats.batchOperations = batchOps;
    stats.avgBatchSizeP = batchOps > 0
        ? static_cast<double>(totalBatchElements) / static_cast<double>(batchOps)
        : 1.0;
    stats.efficiencyRatioK = (2.0 * stats.avgBatchSizeP + 5.0) / stats.avgBatchSizeP;
    stats.movesPerPiece = stats.centerPieces > 0
        ? static_cast<double>(stats.totalMoves) / static_cast<double>(stats.centerPieces)
        : 0.0;
    stats.solveTimeMs = std::chrono::duration<double, std::milli>(tEnd - tStart).count();
    stats.centersSolved = areCentersSolved(cube);

    return stats;
}

} // namespace rcube
