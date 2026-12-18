#include "rcube/cube.hpp"
#include "rcube/face.hpp"
#include "rcube/solver.hpp"
#include "rcube/tiny_png_out.hpp"

#include <cassert>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <vector>

static void testFaceZeroCostRotations() {
    rcube::Face face(4, 0);
    // Write unique values 0..15
    for (rcube::uint r = 0; r < 4; ++r) {
        for (rcube::uint c = 0; c < 4; ++c) {
            face.SetRC(r, c, static_cast<rcube::byte>(r * 4 + c));
        }
    }
    assert(face.GetRC(0, 0) == 0);
    assert(face.GetRC(0, 3) == 3);

    // 90 deg CW: top-left (0,0) gets old bottom-left (3,0) = 12
    face.RotateCW();
    assert(face.orientation() == 1);
    assert(face.GetRC(0, 0) == 12);
    assert(face.GetRC(0, 3) == 0);

    // 4x CW returns to original
    face.RotateCW();
    face.RotateCW();
    face.RotateCW();
    assert(face.orientation() == 0);
    assert(face.GetRC(0, 0) == 0);
    assert(face.GetRC(3, 3) == 15);
    std::cout << "[PASS] testFaceZeroCostRotations\n";
}

static void testCubeTurnReversibility() {
    rcube::RCube cube(5);
    assert(cube.isSolved());

    // 4 turns of any slice returns to solved
    for (int i = 0; i < 4; ++i) cube.turnU(1, 1);
    assert(cube.isSolved());

    for (int i = 0; i < 4; ++i) cube.turnR(2, 1);
    assert(cube.isSolved());

    for (int i = 0; i < 4; ++i) cube.turnF(3, 1);
    assert(cube.isSolved());

    // Scramble and exact inverse
    auto moves = cube.scramble(40, 12345);
    assert(!cube.isSolved());
    for (auto it = moves.rbegin(); it != moves.rend(); ++it) {
        rcube::Move inv = *it;
        if (inv.dir == 1) inv.dir = -1;
        else if (inv.dir == -1) inv.dir = 1;
        cube.applyMove(inv);
    }
    assert(cube.isSolved());
    std::cout << "[PASS] testCubeTurnReversibility\n";
}

static void testBatchCommutatorCenterSolver() {
    for (rcube::uint n : {4u, 8u, 16u, 32u}) {
        rcube::RCube cube(n);
        cube.scramble(50, 999 + n);
        auto stats = rcube::RCubeSolver::solveCenters(cube);
        assert(stats.centersSolved);
        assert(rcube::RCubeSolver::areCentersSolved(cube));
        assert(stats.stages.size() == 15);
        std::cout << "[PASS] testBatchCommutatorCenterSolver N=" << n
                  << " moves=" << stats.totalMoves
                  << " avgP=" << stats.avgBatchSizeP
                  << " k=" << stats.efficiencyRatioK << "\n";
    }
}

static void testTinyPngOutput() {
    rcube::RCube cube(8);
    cube.scramble(20, 77);
    const std::string tmpPng = "test_rcube_net.png";
    cube.renderNetPng(tmpPng, 64);

    std::ifstream in(tmpPng, std::ios::binary);
    assert(in.good());
    char sig[8]{};
    in.read(sig, 8);
    assert(static_cast<unsigned char>(sig[0]) == 137);
    assert(sig[1] == 'P' && sig[2] == 'N' && sig[3] == 'G');
    in.close();
    std::remove(tmpPng.c_str());
    std::cout << "[PASS] testTinyPngOutput\n";
}

int main() {
    testFaceZeroCostRotations();
    testCubeTurnReversibility();
    testBatchCommutatorCenterSolver();
    testTinyPngOutput();
    std::cout << "All RCube engine tests passed.\n";
    return 0;
}
