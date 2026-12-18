#pragma once

#include <cstdint>
#include <fstream>
#include <ostream>
#include <stdexcept>
#include <string>
#include <vector>

namespace rcube {

/**
 * Lightweight, dependency-free RGB8.8.8 PNG writer inspired by Tiny PNG Output.
 * Writes valid PNG files using uncompressed DEFLATE blocks (RFC 1951) wrapped
 * in a zlib stream (RFC 1950) with CRC-32 and Adler-32 checksums.
 */
class TinyPngOut {
public:
    TinyPngOut(uint32_t width, uint32_t height, std::ostream& out)
        : width_(width), height_(height), out_(out) {
        if (width_ == 0 || height_ == 0) {
            throw std::invalid_argument("PNG dimensions must be positive");
        }
        writeSignature();
        writeIHDR();
    }

    static void writeRgb888(const std::string& path,
                            uint32_t width,
                            uint32_t height,
                            const std::vector<uint8_t>& rgbPixels) {
        if (rgbPixels.size() != static_cast<size_t>(width) * height * 3) {
            throw std::invalid_argument("RGB pixel buffer size mismatch");
        }
        std::ofstream file(path, std::ios::binary);
        if (!file) {
            throw std::runtime_error("Failed to open output PNG file: " + path);
        }
        TinyPngOut writer(width, height, file);
        writer.writePixels(rgbPixels.data(), rgbPixels.size());
        writer.finish();
    }

    void writePixels(const uint8_t* pixels, size_t byteCount) {
        const size_t expected = static_cast<size_t>(width_) * height_ * 3;
        if (byteCount != expected) {
            throw std::invalid_argument("Pixel buffer size does not match image dimensions");
        }

        // Build raw scanlines: each row has 1 filter byte (0 = None) + width * 3 RGB bytes
        const size_t rowBytes = static_cast<size_t>(width_) * 3 + 1;
        std::vector<uint8_t> raw(rowBytes * height_);
        for (uint32_t y = 0; y < height_; ++y) {
            const size_t dstOffset = y * rowBytes;
            const size_t srcOffset = static_cast<size_t>(y) * width_ * 3;
            raw[dstOffset] = 0; // Filter type 0 (None)
            std::copy(pixels + srcOffset, pixels + srcOffset + width_ * 3,
                      raw.begin() + static_cast<std::ptrdiff_t>(dstOffset + 1));
        }

        // Wrap in zlib stream with stored DEFLATE blocks (max 65535 bytes per block)
        std::vector<uint8_t> zlibStream;
        zlibStream.reserve(raw.size() + 64 + (raw.size() / 65535 + 1) * 5);
        zlibStream.push_back(0x78); // CMF: Deflate, 32K window
        zlibStream.push_back(0x01); // FLG: FCHECK so (0x7801 % 31 == 0), no dict, fastest

        uint32_t adler = adler32(raw.data(), raw.size());
        size_t offset = 0;
        while (offset < raw.size()) {
            const size_t remaining = raw.size() - offset;
            const uint16_t blockLen = static_cast<uint16_t>(remaining > 65535 ? 65535 : remaining);
            const bool isFinal = (offset + blockLen == raw.size());
            zlibStream.push_back(isFinal ? 0x01 : 0x00);
            zlibStream.push_back(static_cast<uint8_t>(blockLen & 0xFF));
            zlibStream.push_back(static_cast<uint8_t>((blockLen >> 8) & 0xFF));
            const uint16_t nlen = static_cast<uint16_t>(~blockLen);
            zlibStream.push_back(static_cast<uint8_t>(nlen & 0xFF));
            zlibStream.push_back(static_cast<uint8_t>((nlen >> 8) & 0xFF));
            zlibStream.insert(zlibStream.end(),
                              raw.begin() + static_cast<std::ptrdiff_t>(offset),
                              raw.begin() + static_cast<std::ptrdiff_t>(offset + blockLen));
            offset += blockLen;
        }

        appendUint32BE(zlibStream, adler);
        writeChunk("IDAT", zlibStream.data(), zlibStream.size());
    }

    void finish() {
        writeChunk("IEND", nullptr, 0);
        out_.flush();
    }

private:
    uint32_t width_;
    uint32_t height_;
    std::ostream& out_;

    void writeSignature() {
        static constexpr uint8_t sig[8] = {137, 80, 78, 71, 13, 10, 26, 10};
        out_.write(reinterpret_cast<const char*>(sig), 8);
    }

    void writeIHDR() {
        std::vector<uint8_t> ihdr;
        ihdr.reserve(13);
        appendUint32BE(ihdr, width_);
        appendUint32BE(ihdr, height_);
        ihdr.push_back(8); // Bit depth: 8
        ihdr.push_back(2); // Color type: 2 (Truecolor RGB8.8.8)
        ihdr.push_back(0); // Compression: 0 (Deflate)
        ihdr.push_back(0); // Filter: 0 (Adaptive)
        ihdr.push_back(0); // Interlace: 0 (None)
        writeChunk("IHDR", ihdr.data(), ihdr.size());
    }

    void writeChunk(const char type[4], const uint8_t* data, size_t len) {
        uint8_t lenBuf[4];
        lenBuf[0] = static_cast<uint8_t>((len >> 24) & 0xFF);
        lenBuf[1] = static_cast<uint8_t>((len >> 16) & 0xFF);
        lenBuf[2] = static_cast<uint8_t>((len >> 8) & 0xFF);
        lenBuf[3] = static_cast<uint8_t>(len & 0xFF);
        out_.write(reinterpret_cast<const char*>(lenBuf), 4);
        out_.write(type, 4);
        if (len > 0 && data != nullptr) {
            out_.write(reinterpret_cast<const char*>(data), static_cast<std::streamsize>(len));
        }

        uint32_t crc = 0xFFFFFFFFu;
        crc = updateCrc32(crc, reinterpret_cast<const uint8_t*>(type), 4);
        if (len > 0 && data != nullptr) {
            crc = updateCrc32(crc, data, len);
        }
        crc ^= 0xFFFFFFFFu;

        uint8_t crcBuf[4];
        crcBuf[0] = static_cast<uint8_t>((crc >> 24) & 0xFF);
        crcBuf[1] = static_cast<uint8_t>((crc >> 16) & 0xFF);
        crcBuf[2] = static_cast<uint8_t>((crc >> 8) & 0xFF);
        crcBuf[3] = static_cast<uint8_t>(crc & 0xFF);
        out_.write(reinterpret_cast<const char*>(crcBuf), 4);
    }

    static void appendUint32BE(std::vector<uint8_t>& buf, uint32_t val) {
        buf.push_back(static_cast<uint8_t>((val >> 24) & 0xFF));
        buf.push_back(static_cast<uint8_t>((val >> 16) & 0xFF));
        buf.push_back(static_cast<uint8_t>((val >> 8) & 0xFF));
        buf.push_back(static_cast<uint8_t>(val & 0xFF));
    }

    static uint32_t updateCrc32(uint32_t crc, const uint8_t* data, size_t len) {
        for (size_t i = 0; i < len; ++i) {
            crc ^= data[i];
            for (int bit = 0; bit < 8; ++bit) {
                crc = (crc & 1u) ? ((crc >> 1) ^ 0xEDB88320u) : (crc >> 1);
            }
        }
        return crc;
    }

    static uint32_t adler32(const uint8_t* data, size_t len) {
        constexpr uint32_t MOD_ADLER = 65521u;
        uint32_t a = 1;
        uint32_t b = 0;
        for (size_t i = 0; i < len; ++i) {
            a = (a + data[i]) % MOD_ADLER;
            b = (b + a) % MOD_ADLER;
        }
        return (b << 16) | a;
    }
};

} // namespace rcube
