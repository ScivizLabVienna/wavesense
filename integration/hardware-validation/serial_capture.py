#!/usr/bin/env python3
"""Bounded, passive USB serial capture/replay. Replay never opens hardware."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import time
import importlib
from pathlib import Path
from typing import BinaryIO

try:
    serial = importlib.import_module("serial")
except ImportError:  # Keep replay/classification usable without pyserial installed.
    serial = None

MAX_BYTES = 1_048_576
MAX_SECONDS = 30.0
MAX_READ = 4096


def _atomic_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    with tmp.open("w", encoding="utf-8", newline="\n") as f:
        json.dump(value, f, indent=2)
        f.write("\n")
    os.replace(tmp, path)


def capture(stream: BinaryIO, output: Path, *, max_bytes: int, duration: float,
            clock=time.monotonic) -> dict:
    if not 1 <= max_bytes <= MAX_BYTES or not 0 < duration <= MAX_SECONDS:
        raise ValueError(f"limits: max_bytes 1..{MAX_BYTES}, duration (0,{MAX_SECONDS}]")
    output.parent.mkdir(parents=True, exist_ok=True)
    started = clock()
    count = 0
    digest = hashlib.sha256()
    try:
        with output.open("xb") as dest:
            while count < max_bytes and clock() - started < duration:
                chunk = stream.read(min(MAX_READ, max_bytes - count))
                if not chunk:
                    break
                dest.write(chunk)
                digest.update(chunk)
                count += len(chunk)
    except FileExistsError:
        raise
    except BaseException:
        output.unlink(missing_ok=True)
        raise
    receipt = {"schema": "passive-serial-capture/v1", "bytes": count,
               "sha256": digest.hexdigest(), "max_bytes": max_bytes,
               "duration_limit_s": duration, "elapsed_s": min(clock()-started, duration),
               "complete": count < max_bytes and clock()-started < duration}
    _atomic_json(output.with_suffix(output.suffix + ".json"), receipt)
    return receipt


def replay(source: Path, sink: BinaryIO, *, max_bytes: int = MAX_BYTES) -> int:
    if not 1 <= max_bytes <= MAX_BYTES:
        raise ValueError(f"max_bytes must be 1..{MAX_BYTES}")
    count = 0
    with source.open("rb") as f:
        while count < max_bytes:
            chunk = f.read(min(MAX_READ, max_bytes-count))
            if not chunk:
                break
            sink.write(chunk)
            count += len(chunk)
    return count



def capture_serial(port: str, output: Path, *, baudrate: int = 115200,
                   max_bytes: int = MAX_BYTES, duration: float = MAX_SECONDS,
                   timeout: float = 0.1) -> dict:
    """Passively read an explicitly named serial port; never writes to it."""
    if serial is None:
        raise RuntimeError("pyserial is required for serial capture; install pyserial")
    if not port or not 1 <= baudrate <= 4_000_000 or not 0 < timeout <= 1:
        raise ValueError("port, baudrate 1..4000000, and timeout (0,1] required")
    if not 1 <= max_bytes <= MAX_BYTES or not 0 < duration <= MAX_SECONDS:
        raise ValueError(f"limits: max_bytes 1..{MAX_BYTES}, duration (0,{MAX_SECONDS}]")
    # Construct and open only after validating bounds. No enumerate, reset, or write calls.
    with serial.Serial(port=port, baudrate=baudrate, timeout=timeout,
                       write_timeout=timeout, dsrdtr=False, rtscts=False, xonxoff=False) as device:
        return capture(device, output, max_bytes=max_bytes, duration=duration)


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="command", required=True)
    c = sub.add_parser("capture", help="passively capture from an already-open serial stream")
    c.add_argument("output", type=Path)
    c.add_argument("--max-bytes", type=int, default=MAX_BYTES)
    c.add_argument("--duration", type=float, default=MAX_SECONDS)
    c.add_argument("--port", help="explicit serial port name; opens read-only capture")
    c.add_argument("--baudrate", type=int, default=115200)
    r = sub.add_parser("replay", help="write saved bytes to stdout; never opens a device")
    r.add_argument("input", type=Path)
    r.add_argument("--max-bytes", type=int, default=MAX_BYTES)
    a = p.parse_args(argv)
    try:
        if a.command == "capture":
            if a.port:
                result = capture_serial(a.port, a.output, max_bytes=a.max_bytes,
                                        duration=a.duration, baudrate=a.baudrate)
            else:
                result = capture(sys.stdin.buffer, a.output, max_bytes=a.max_bytes,
                                 duration=a.duration)
            print(json.dumps(result, sort_keys=True), file=sys.stderr)
        else:
            replay(a.input, sys.stdout.buffer, max_bytes=a.max_bytes)
    except (OSError, ValueError, RuntimeError) as e:
        p.error(str(e))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
