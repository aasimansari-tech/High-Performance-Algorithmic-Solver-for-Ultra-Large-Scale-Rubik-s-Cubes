#include "rcube/cube.hpp"
#include "rcube/tiny_png_out.hpp"

#include <algorithm>
#include <random>
#include <stdexcept>

namespace rcube {

RCube::RCube(uint size) : N_(size) {
    if (size == 0 || size > 65536u) {
        throw std::invalid_argument("Cube size must be in [1, 65536]");
    }
    for (uint8_t i = 0; i < 6; ++i) {
        faces_[i].init(N_, i);
    }
    stripBuf1_.resize(N_);
    stripBuf2_.resize(N_);
    stripBuf3_.resize(N_);
    stripBuf4_.resize(N_);
}

void RCube::reset() {
    for (uint8_t i = 0; i < 6; ++i) {
        faces_[i].fill(i);
    }
    moveCount_ = 0;
}

bool RCube::isSolved() const {
    for (const auto& f : faces_) {
        if (!f.isUniform()) return false;
    }
    return true;
}

void RCube::turnU(uint slice, int8_t dir) {
    if (slice >= N_) throw std::out_of_range("Slice index out of range");
    const int turns = ((dir % 4) + 4) % 4;
    if (turns == 0) return;

    ++moveCount_;
    if (slice == 0) {
        if (turns == 1) faces_[0].RotateCW();
        else if (turns == 2) faces_[0].Rotate180();
        else faces_[0].RotateCCW();
    }
    if (slice == N_ - 1u) {
        if (turns == 1) faces_[5].RotateCCW();
        else if (turns == 2) faces_[5].Rotate180();
        else faces_[5].RotateCW();
    }
    if (N_ == 1) return;

    // Row `slice` on F(1), L(4), B(3), R(2)
    for (uint c = 0; c < N_; ++c) {
        stripBuf1_[c] = faces_[1].GetRC(slice, c); // F
        stripBuf2_[c] = faces_[4].GetRC(slice, c); // L
        stripBuf3_[c] = faces_[3].GetRC(slice, c); // B
        stripBuf4_[c] = faces_[2].GetRC(slice, c); // R
    }

    if (turns == 1) {
        // F -> L -> B -> R -> F
        for (uint c = 0; c < N_; ++c) {
            faces_[4].SetRC(slice, c, stripBuf1_[c]);
            faces_[3].SetRC(slice, c, stripBuf2_[c]);
            faces_[2].SetRC(slice, c, stripBuf3_[c]);
            faces_[1].SetRC(slice, c, stripBuf4_[c]);
        }
    } else if (turns == 2) {
        for (uint c = 0; c < N_; ++c) {
            faces_[3].SetRC(slice, c, stripBuf1_[c]);
            faces_[2].SetRC(slice, c, stripBuf2_[c]);
            faces_[1].SetRC(slice, c, stripBuf3_[c]);
            faces_[4].SetRC(slice, c, stripBuf4_[c]);
        }
    } else {
        // F -> R -> B -> L -> F
        for (uint c = 0; c < N_; ++c) {
            faces_[2].SetRC(slice, c, stripBuf1_[c]);
            faces_[3].SetRC(slice, c, stripBuf4_[c]);
            faces_[4].SetRC(slice, c, stripBuf3_[c]);
            faces_[1].SetRC(slice, c, stripBuf2_[c]);
        }
    }
}

void RCube::turnR(uint slice, int8_t dir) {
    if (slice >= N_) throw std::out_of_range("Slice index out of range");
    const int turns = ((dir % 4) + 4) % 4;
    if (turns == 0) return;

    ++moveCount_;
    if (slice == 0) {
        if (turns == 1) faces_[2].RotateCW();
        else if (turns == 2) faces_[2].Rotate180();
        else faces_[2].RotateCCW();
    }
    if (slice == N_ - 1u) {
        if (turns == 1) faces_[4].RotateCCW();
        else if (turns == 2) faces_[4].Rotate180();
        else faces_[4].RotateCW();
    }
    if (N_ == 1) return;

    const uint col = N_ - 1u - slice;
    for (uint r = 0; r < N_; ++r) {
        stripBuf1_[r] = faces_[1].GetRC(r, col);           // F
        stripBuf2_[r] = faces_[0].GetRC(r, col);           // U
        stripBuf3_[r] = faces_[3].GetRC(N_ - 1u - r, slice); // B (inverted)
        stripBuf4_[r] = faces_[5].GetRC(r, col);           // D
    }

    if (turns == 1) {
        // F -> U -> B(inv) -> D -> F
        for (uint r = 0; r < N_; ++r) {
            faces_[0].SetRC(r, col, stripBuf1_[r]);
            faces_[3].SetRC(N_ - 1u - r, slice, stripBuf2_[r]);
            faces_[5].SetRC(r, col, stripBuf3_[r]);
            faces_[1].SetRC(r, col, stripBuf4_[r]);
        }
    } else if (turns == 2) {
        for (uint r = 0; r < N_; ++r) {
            faces_[3].SetRC(N_ - 1u - r, slice, stripBuf1_[r]);
            faces_[5].SetRC(r, col, stripBuf2_[r]);
            faces_[1].SetRC(r, col, stripBuf3_[r]);
            faces_[0].SetRC(r, col, stripBuf4_[r]);
        }
    } else {
        // F -> D -> B(inv) -> U -> F
        for (uint r = 0; r < N_; ++r) {
            faces_[5].SetRC(r, col, stripBuf1_[r]);
            faces_[3].SetRC(N_ - 1u - r, slice, stripBuf4_[r]);
            faces_[0].SetRC(r, col, stripBuf3_[r]);
            faces_[1].SetRC(r, col, stripBuf2_[r]);
        }
    }
}

void RCube::turnF(uint slice, int8_t dir) {
    if (slice >= N_) throw std::out_of_range("Slice index out of range");
    const int turns = ((dir % 4) + 4) % 4;
    if (turns == 0) return;

    ++moveCount_;
    if (slice == 0) {
        if (turns == 1) faces_[1].RotateCW();
        else if (turns == 2) faces_[1].Rotate180();
        else faces_[1].RotateCCW();
    }
    if (slice == N_ - 1u) {
        if (turns == 1) faces_[3].RotateCCW();
        else if (turns == 2) faces_[3].Rotate180();
        else faces_[3].RotateCW();
    }
    if (N_ == 1) return;

    const uint opp = N_ - 1u - slice;
    for (uint i = 0; i < N_; ++i) {
        stripBuf1_[i] = faces_[0].GetRC(opp, i);           // U bottom-ish row (left->right)
        stripBuf2_[i] = faces_[2].GetRC(i, slice);         // R left-ish col (top->bottom)
        stripBuf3_[i] = faces_[5].GetRC(slice, opp - i + slice - slice); // D row (right->left below)
    }
    // Re-read D and L cleanly:
    for (uint i = 0; i < N_; ++i) {
        stripBuf3_[i] = faces_[5].GetRC(slice, N_ - 1u - i); // D top-ish row (right->left)
        stripBuf4_[i] = faces_[4].GetRC(N_ - 1u - i, opp);   // L right-ish col (bottom->top)
    }

    if (turns == 1) {
        // U -> R -> D -> L -> U
        for (uint i = 0; i < N_; ++i) {
            faces_[2].SetRC(i, slice, stripBuf1_[i]);
            faces_[5].SetRC(slice, N_ - 1u - i, stripBuf2_[i]);
            faces_[4].SetRC(N_ - 1u - i, opp, stripBuf3_[i]);
            faces_[0].SetRC(opp, i, stripBuf4_[i]);
        }
    } else if (turns == 2) {
        for (uint i = 0; i < N_; ++i) {
            faces_[5].SetRC(slice, N_ - 1u - i, stripBuf1_[i]);
            faces_[4].SetRC(N_ - 1u - i, opp, stripBuf2_[i]);
            faces_[0].SetRC(opp, i, stripBuf3_[i]);
            faces_[2].SetRC(i, slice, stripBuf4_[i]);
        }
    } else {
        // U -> L -> D -> R -> U
        for (uint i = 0; i < N_; ++i) {
            faces_[4].SetRC(N_ - 1u - i, opp, stripBuf1_[i]);
            faces_[5].SetRC(slice, N_ - 1u - i, stripBuf4_[i]);
            faces_[2].SetRC(i, slice, stripBuf3_[i]);
            faces_[0].SetRC(opp, i, stripBuf2_[i]);
        }
    }
}

void RCube::applyMove(const Move& move) {
    switch (move.axis) {
        case Axis::Y: turnU(move.slice, move.dir); break;
        case Axis::X: turnR(move.slice, move.dir); break;
        case Axis::Z: turnF(move.slice, move.dir); break;
    }
}

std::vector<Move> RCube::scramble(uint numMoves, uint64_t seed) {
    std::mt19937_64 rng(seed);
    std::uniform_int_distribution<int> axisDist(0, 2);
    std::uniform_int_distribution<uint> sliceDist(0, N_ - 1u);
    static constexpr int8_t dirs[3] = {1, -1, 2};
    std::uniform_int_distribution<int> dirDist(0, 2);

    std::vector<Move> moves;
    moves.reserve(numMoves);
    for (uint i = 0; i < numMoves; ++i) {
        Move m{static_cast<Axis>(axisDist(rng)), sliceDist(rng), dirs[dirDist(rng)]};
        applyMove(m);
        moves.push_back(m);
    }
    return moves;
}

size_t RCube::totalMemoryBytes() const noexcept {
    size_t total = 0;
    for (const auto& f : faces_) {
        total += f.memoryBytes();
    }
    total += stripBuf1_.capacity() + stripBuf2_.capacity()
           + stripBuf3_.capacity() + stripBuf4_.capacity();
    return total;
}

RgbColor RCube::defaultColorRgb(byte colorIndex) {
    switch (colorIndex % 6) {
        case 0: return {248, 250, 252}; // U: White
        case 1: return {34, 197, 94};   // F: Green
        case 2: return {239, 68, 68};   // R: Red
        case 3: return {59, 130, 246};  // B: Blue
        case 4: return {249, 115, 22};  // L: Orange
        case 5: return {250, 204, 21};  // D: Yellow
        default: return {128, 128, 128};
    }
}

const char* RCube::faceName(FaceId id) {
    switch (id) {
        case FaceId::U: return "U";
        case FaceId::F: return "F";
        case FaceId::R: return "R";
        case FaceId::B: return "B";
        case FaceId::L: return "L";
        case FaceId::D: return "D";
        default: return "?";
    }
}

void RCube::renderNetPng(const std::string& path, uint maxFacePixels) const {
    const uint facePx = std::min(std::max(N_, 32u), maxFacePixels);
    const uint gap = 4u;
    const uint width = 4u * facePx + 5u * gap;
    const uint height = 3u * facePx + 4u * gap;

    // Dark slate background
    std::vector<uint8_t> pixels(static_cast<size_t>(width) * height * 3, 18);

    struct Placement {
        FaceId id;
        uint gridX;
        uint gridY;
    };
    static constexpr Placement placements[6] = {
        {FaceId::U, 1, 0},
        {FaceId::L, 0, 1},
        {FaceId::F, 1, 1},
        {FaceId::R, 2, 1},
        {FaceId::B, 3, 1},
        {FaceId::D, 1, 2},
    };

    for (const auto& p : placements) {
        const uint originX = gap + p.gridX * (facePx + gap);
        const uint originY = gap + p.gridY * (facePx + gap);
        const Face& f = face(p.id);
        for (uint py = 0; py < facePx; ++py) {
            const uint r = static_cast<uint>((static_cast<uint64_t>(py) * N_) / facePx);
            for (uint px = 0; px < facePx; ++px) {
                const uint c = static_cast<uint>((static_cast<uint64_t>(px) * N_) / facePx);
                const RgbColor col = defaultColorRgb(f.GetRC(r, c));
                const size_t idx = (static_cast<size_t>(originY + py) * width + (originX + px)) * 3;
                pixels[idx] = col.r;
                pixels[idx + 1] = col.g;
                pixels[idx + 2] = col.b;
            }
        }
    }

    TinyPngOut::writeRgb888(path, width, height, pixels);
}

} // namespace rcube
