#include "rcube/cube.hpp"
#include "rcube/solver.hpp"

#include <cstdlib>
#include <iomanip>
#include <iostream>
#include <string>

static void printUsage(const char* prog) {
    std::cout << "RCube: High-Performance Algorithmic Solver for Ultra-Large Rubik's Cubes\n"
              << "Usage: " << prog << " [options]\n"
              << "  --size <N>        Cube dimension N in [1, 65536] (default: 16)\n"
              << "  --scramble <M>    Number of random scramble moves (default: 60)\n"
              << "  --seed <S>        RNG seed for scramble (default: 42)\n"
              << "  --solve           Run 15-stage batch commutator center solver\n"
              << "  --render <path>   Export RGB8.8.8 PNG net via TinyPngOut\n"
              << "  --json            Print structured JSON metrics\n"
              << "  --help            Show this help message\n";
}

int main(int argc, char** argv) {
    rcube::uint size = 16;
    rcube::uint scrambleMoves = 60;
    uint64_t seed = 42;
    bool doSolve = false;
    bool jsonOut = false;
    std::string renderPath;

    for (int i = 1; i < argc; ++i) {
        std::string arg = argv[i];
        if (arg == "--size" && i + 1 < argc) {
            size = static_cast<rcube::uint>(std::stoul(argv[++i]));
        } else if (arg == "--scramble" && i + 1 < argc) {
            scrambleMoves = static_cast<rcube::uint>(std::stoul(argv[++i]));
        } else if (arg == "--seed" && i + 1 < argc) {
            seed = std::stoull(argv[++i]);
        } else if (arg == "--solve") {
            doSolve = true;
        } else if (arg == "--render" && i + 1 < argc) {
            renderPath = argv[++i];
        } else if (arg == "--json") {
            jsonOut = true;
        } else if (arg == "--help") {
            printUsage(argv[0]);
            return 0;
        }
    }

    rcube::RCube cube(size);
    cube.scramble(scrambleMoves, seed);

    rcube::SolverStats stats{};
    if (doSolve) {
        stats = rcube::RCubeSolver::solveCenters(cube);
    }

    if (!renderPath.empty()) {
        cube.renderNetPng(renderPath);
    }

    if (jsonOut) {
        std::cout << std::fixed << std::setprecision(4)
                  << "{\n"
                  << "  \"cubeSize\": " << size << ",\n"
                  << "  \"memoryBytes\": " << cube.totalMemoryBytes() << ",\n"
                  << "  \"totalPieces\": " << (6ULL * size * size) << ",\n"
                  << "  \"solved\": " << (doSolve ? (stats.centersSolved ? "true" : "false") : "false") << ",\n"
                  << "  \"totalMoves\": " << stats.totalMoves << ",\n"
                  << "  \"batchOperations\": " << stats.batchOperations << ",\n"
                  << "  \"avgBatchSizeP\": " << stats.avgBatchSizeP << ",\n"
                  << "  \"efficiencyRatioK\": " << stats.efficiencyRatioK << ",\n"
                  << "  \"theoreticalShiftLoad\": " << stats.theoreticalShiftLoad << ",\n"
                  << "  \"movesPerPiece\": " << stats.movesPerPiece << ",\n"
                  << "  \"solveTimeMs\": " << stats.solveTimeMs << "\n"
                  << "}\n";
    } else {
        std::cout << "RCube N=" << size << " (" << (cube.totalMemoryBytes() / 1024.0) << " KB)\n";
        if (doSolve) {
            std::cout << "  Centers Solved : " << (stats.centersSolved ? "YES" : "NO") << "\n"
                      << "  Total Moves    : " << stats.totalMoves << "\n"
                      << "  Batch Ops      : " << stats.batchOperations << "\n"
                      << "  Avg Batch P    : " << std::fixed << std::setprecision(2) << stats.avgBatchSizeP << "\n"
                      << "  Efficiency k   : " << std::setprecision(4) << stats.efficiencyRatioK << "\n"
                      << "  Solve Time     : " << std::setprecision(2) << stats.solveTimeMs << " ms\n";
        }
        if (!renderPath.empty()) {
            std::cout << "  Rendered PNG   : " << renderPath << "\n";
        }
    }

    return (doSolve && !stats.centersSolved) ? 1 : 0;
}
