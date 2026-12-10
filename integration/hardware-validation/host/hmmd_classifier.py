#!/usr/bin/env python3
"""Offline HMMD debug-frame decoder/classifier; never accesses hardware."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Iterable

RANGES = 16
DOPPLERS = 20
FRAME_BYTES = 1288
HEADER = bytes((0xAA, 0xBF, 0x10, 0x14))
TRAILER = bytes((0xFD, 0xFC, 0xFB, 0xFA))


class DebugDecoder:
    """Streaming implementation of research/radar-inversion/debug-decoder.mjs."""
    def __init__(self):
        self.pending = b""
        self.frames = self.rejected = self.skipped = 0

    def push(self, chunk: bytes) -> list[dict]:
        if not isinstance(chunk, (bytes, bytearray, memoryview)):
            raise TypeError("bytes-like chunk required")
        data = self.pending + bytes(chunk)
        cursor = 0
        output = []
        while cursor < len(data):
            start = data.find(HEADER, cursor)
            if start < 0:
                keep = 0
                for size in range(min(len(HEADER)-1, len(data)-cursor), 0, -1):
                    if data.endswith(HEADER[:size]):
                        keep = size
                        break
                self.skipped += len(data) - cursor - keep
                cursor = len(data) - keep
                break
            self.skipped += start - cursor
            cursor = start
            if len(data) - start < FRAME_BYTES:
                break
            if data[start + FRAME_BYTES-len(TRAILER):start+FRAME_BYTES] != TRAILER:
                self.rejected += 1
                self.skipped += 1
                cursor += 1
                continue
            raw = data[start:start+FRAME_BYTES]
            # Wire order is Doppler-major. Expose range-major indexing, raw u32.
            power = [0] * (RANGES * DOPPLERS)
            for d in range(DOPPLERS):
                for r in range(RANGES):
                    offset = 4 + 4 * (d * RANGES + r)
                    power[r * DOPPLERS + d] = int.from_bytes(raw[offset:offset+4], "little")
            output.append({"raw": raw, "power": power, "index": self.frames})
            self.frames += 1
            cursor = start + FRAME_BYTES
        self.pending = data[cursor:]
        if len(self.pending) >= FRAME_BYTES:
            raise RuntimeError("decoder buffer invariant")
        return output


def classify_bytes(chunks: Iterable[bytes]) -> dict:
    decoder = DebugDecoder()
    ranges = [0] * RANGES
    dopplers = [0] * DOPPLERS
    total = max_power = 0
    for chunk in chunks:
        for frame in decoder.push(chunk):
            for r in range(RANGES):
                for d in range(DOPPLERS):
                    value = frame["power"][r * DOPPLERS + d]
                    ranges[r] += value
                    dopplers[d] += value
                    total += 1
                    max_power = max(max_power, value)
    complete = decoder.frames
    return {
        "schema": "hmmd-debug-classification/v1",
        "frames": complete,
        "incomplete_trailing_bytes": len(decoder.pending),
        "rejected_candidates": decoder.rejected,
        "skipped_bytes": decoder.skipped,
        "samples": total,
        "mean_raw_power": total and total_power(ranges) / total or None,
        "max_raw_power": max_power if complete else None,
        "range_raw_power_sum": ranges,
        "doppler_raw_power_sum": dopplers,
        "classification": "unknown" if not complete else "decoded_unclassified",
        "loss": "unknown",
        "limitations": ["No checksum is documented; payload corruption is undetectable.",
                        "No device sequence counter exists in this frame format; frame loss is unknown.",
                        "Raw unsigned words are not calibrated physical power or velocity."],
    }


def total_power(range_sums: list[int]) -> int:
    return sum(range_sums)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="saved raw binary HMMD stream")
    parser.add_argument("--text", action="store_true", help="print a human-readable report")
    args = parser.parse_args(argv)
    with args.input.open("rb") as source:
        result = classify_bytes(iter(lambda: source.read(4096), b""))
    if args.text:
        print(f"HMMD debug classification: {result['classification']}")
        print(f"Frames decoded: {result['frames']}; loss: unknown (no sequence counter)")
        print(f"Rejected candidates: {result['rejected_candidates']}; skipped bytes: {result['skipped_bytes']}")
        print(f"Incomplete trailing bytes: {result['incomplete_trailing_bytes']}")
        print(f"Mean/max raw u32: {result['mean_raw_power']} / {result['max_raw_power']}")
        print("Range/Doppler sums are raw unsigned words; no calibrated physical inference.")
    else:
        print(json.dumps(result, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
