#!/usr/bin/env python3
"""Offline classifier for newline-delimited WaveSense radar frame JSON."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Iterable


def classify_frames(lines: Iterable[str]) -> dict:
    """Classify JSONL frame records and expose sequence loss/timing explicitly."""
    frames = invalid = duplicate_or_reordered = dropped = 0
    timestamps: list[float] = []
    last_seq = None
    for raw in lines:
        if not raw.strip():
            continue
        try:
            record = json.loads(raw)
            if not isinstance(record, dict):
                raise ValueError("frame must be a JSON object")
            seq, timestamp = record["seq"], record["timestamp_s"]
            if isinstance(seq, bool) or not isinstance(seq, int) or seq < 0:
                raise ValueError("seq must be a non-negative integer")
            if isinstance(timestamp, bool) or not isinstance(timestamp, (int, float)):
                raise ValueError("timestamp_s must be numeric")
            if "targets" in record and (isinstance(record["targets"], bool) or not isinstance(record["targets"], int) or record["targets"] < 0):
                raise ValueError("targets must be a non-negative integer")
            if "detections" in record and not isinstance(record["detections"], list):
                raise ValueError("detections must be a list")
            timestamp = float(timestamp)
            if timestamp < 0:
                raise ValueError("timestamp_s must be non-negative")
        except (ValueError, KeyError, TypeError, json.JSONDecodeError):
            invalid += 1
            continue
        frames += 1
        timestamps.append(timestamp)
        if last_seq is not None:
            if seq <= last_seq:
                duplicate_or_reordered += 1
            elif seq > last_seq + 1:
                dropped += seq - last_seq - 1
        last_seq = seq
    intervals = [b - a for a, b in zip(timestamps, timestamps[1:])]
    nonpositive = sum(delta <= 0 for delta in intervals)
    positive = [delta for delta in intervals if delta > 0]
    return {
        "schema": "radar-stream-classification/v1", "frames": frames,
        "invalid_lines": invalid, "sequence_gaps": dropped,
        "duplicate_or_reordered_frames": duplicate_or_reordered,
        "timestamp_nonpositive_intervals": nonpositive,
        "timestamp_interval_count": len(intervals),
        "timestamp_interval_min_s": min(positive) if positive else None,
        "timestamp_interval_max_s": max(positive) if positive else None,
        "classification": "empty" if not frames else (
            "loss_or_reorder" if dropped or duplicate_or_reordered else
            "timing_anomaly" if nonpositive else "continuous"),
    }


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="saved JSONL input; no device access")
    args = parser.parse_args(argv)
    with args.input.open("r", encoding="utf-8") as source:
        print(json.dumps(classify_frames(source), sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
