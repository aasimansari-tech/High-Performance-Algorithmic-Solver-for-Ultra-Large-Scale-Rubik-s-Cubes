#pragma once

#include "rcube/face.hpp"
#include <array>
#include <cstdint>
#include <string>
#include <vector>

namespace rcube {

enum class FaceId : uint8_t {
    U = 0, // White
    F = 1, // Green
    R = 2, // Red
    B = 3, // Blue
    L = 4, // Orange
    D = 5  // Yellow
};

enum class Axis : uint8_t {
    Y = 0, // U/D slices (turnU)
    X = 1, // R/L slices (turnR)
    Z = 2  // F/B slices (turnF)
};

struct Move {
    Axis axis;
    uint slice;   // 0 .. N-1
    int8_t dir;   // +1 = CW (90 deg), -1 = CCW (-90 deg), +2 = 180 deg
};

struct RgbColor {
    uint8_t r;
    uint8_t g;
    uint8_t b;
};

/**
 * N-dimensional Rubik's Cube model supporting N in [1, 65536].
 * Faces use O(1) virtual orientation mapping; slice turns update only
 * the 4 affected strips (O(N)) and rotate end-caps in O(1).
 */
class RCube {
public:
    explicit RCube(uint size = 3);

    void reset();
    bool isSolved() const;

    // Single slice turns:
    //   turnU(k, dir): Y-axis slice k (0 = U face, N-1 = D face), dir = +1 (CW from U), -1 (CCW), 2 (180)
    //   turnR(k, dir): X-axis slice k (0 = R face, N-1 = L face), dir = +1 (CW from R), -1 (CCW), 2 (180)
    //   turnF(k, dir): Z-axis slice k (0 = F face, N-1 = B face), dir = +1 (CW from F), -1 (CCW), 2 (180)
    void turnU(uint slice, int8_t dir = 1);
    void turnR(uint slice, int8_t dir = 1);
    void turnF(uint slice, int8_t dir = 1);
    void applyMove(const Move& move);

    // Random scramble using deterministic LCG/MT19937 seed; returns move list
    std::vector<Move> scramble(uint numMoves, uint64_t seed = 42);

    // Render unfolded 6-face net as RGB8.8.8 PNG via TinyPngOut
    void renderNetPng(const std::string& path, uint maxFacePixels = 256) const;

    uint size() const noexcept { return N_; }
    uint64_t moveCount() const noexcept { return moveCount_; }
    void resetMoveCount() noexcept { moveCount_ = 0; }
    size_t totalMemoryBytes() const noexcept;

    const Face& face(FaceId id) const noexcept { return faces_[static_cast<size_t>(id)]; }
    Face& face(FaceId id) noexcept { return faces_[static_cast<size_t>(id)]; }

    static RgbColor defaultColorRgb(byte colorIndex);
    static const char* faceName(FaceId id);

private:
    uint N_;
    std::array<Face, 6> faces_;
    uint64_t moveCount_ = 0;
    std::vector<byte> stripBuf1_;
    std::vector<byte> stripBuf2_;
    std::vector<byte> stripBuf3_;
    std::vector<byte> stripBuf4_;
};

} // namespace rcube
