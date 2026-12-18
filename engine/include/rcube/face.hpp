#pragma once

#include <cstdint>
#include <stdexcept>
#include <vector>

namespace rcube {

using byte = uint8_t;
using uint = uint32_t;

/**
 * Represents one N x N face of an N-dimensional Rubik's Cube.
 *
 * Uses a 2-bit orientation state (0..3 for 0, 90, 180, 270 deg CW) and
 * power-of-two bit-shift row stride (BS) so physical face rotations are
 * O(1) operations with zero element movement.
 */
class Face {
public:
    Face() = default;

    explicit Face(uint size, byte initialColor = 0) {
        init(size, initialColor);
    }

    void init(uint size, byte initialColor = 0) {
        if (size == 0 || size > 65536u) {
            throw std::invalid_argument("Cube layer size N must be in [1, 65536]");
        }
        N_ = size;
        R1_ = size - 1u;
        BS_ = 0u;
        while ((1u << BS_) < size) {
            ++BS_;
        }
        const uint64_t stride = 1ULL << BS_;
        // Allocate stride * N_ elements (for power-of-2 N, stride == N_).
        // Using uint64_t prevents overflow up to N = 65536.
        data_.assign(static_cast<size_t>(stride * N_), initialColor);
        orientation_ = 0;
    }

    // Explicit Inline Transformation Mapping Engine (O(1) read)
    inline byte GetRC(const uint r, const uint c) const {
        switch (orientation_) {
            case 0: return data_[((static_cast<uint64_t>(r)) << BS_) + c];                   // 0 Degrees
            case 1: return data_[((static_cast<uint64_t>(R1_ - c)) << BS_) + r];           // 90 Degrees CW
            case 2: return data_[((static_cast<uint64_t>(R1_ - r)) << BS_) + (R1_ - c)];   // 180 Degrees
            case 3: return data_[((static_cast<uint64_t>(c)) << BS_) + (R1_ - r)];         // 270 Degrees CW
            default: return 0;
        }
    }

    // Inverse mapping for O(1) write respecting current virtual orientation
    inline void SetRC(const uint r, const uint c, const byte val) {
        switch (orientation_) {
            case 0: data_[((static_cast<uint64_t>(r)) << BS_) + c] = val; break;
            case 1: data_[((static_cast<uint64_t>(R1_ - c)) << BS_) + r] = val; break;
            case 2: data_[((static_cast<uint64_t>(R1_ - r)) << BS_) + (R1_ - c)] = val; break;
            case 3: data_[((static_cast<uint64_t>(c)) << BS_) + (R1_ - r)] = val; break;
            default: break;
        }
    }

    // Zero-cost O(1) face rotations
    inline void RotateCW() noexcept { orientation_ = (orientation_ + 1u) & 3u; }
    inline void RotateCCW() noexcept { orientation_ = (orientation_ + 3u) & 3u; }
    inline void Rotate180() noexcept { orientation_ = (orientation_ + 2u) & 3u; }

    inline uint size() const noexcept { return N_; }
    inline uint bitShift() const noexcept { return BS_; }
    inline uint maxIndex() const noexcept { return R1_; }
    inline uint8_t orientation() const noexcept { return orientation_; }

    void fill(byte color) {
        std::fill(data_.begin(), data_.end(), color);
        orientation_ = 0;
    }

    bool isUniform() const {
        if (N_ == 0) return true;
        const byte first = GetRC(0, 0);
        for (uint r = 0; r < N_; ++r) {
            for (uint c = 0; c < N_; ++c) {
                if (GetRC(r, c) != first) return false;
            }
        }
        return true;
    }

    size_t memoryBytes() const noexcept {
        return data_.capacity() * sizeof(byte);
    }

private:
    uint N_ = 0;
    uint R1_ = 0;
    uint BS_ = 0;
    uint8_t orientation_ = 0; // 2-bit orientation (0..3)
    std::vector<byte> data_;
};

} // namespace rcube
