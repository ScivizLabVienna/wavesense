"""Synthetic, hardware-free tests for serial_capture."""
import hashlib
import importlib
import io
import json
import tempfile
import unittest
from pathlib import Path

import serial_capture as sc


class CaptureTests(unittest.TestCase):
    def test_explicit_pyserial_path_is_read_only(self):
        calls = []

        class FakeSerial:
            def __init__(self, **kwargs):
                calls.append(("open", kwargs))
                self.stream = io.BytesIO(b"fixture")
            def __enter__(self):
                return self
            def __exit__(self, *args):
                calls.append(("close", args))
            def read(self, size=-1):
                return self.stream.read(size)
            def write(self, data):
                raise AssertionError("collector must never write")

        original = sc.serial
        sc.serial = type("SerialModule", (), {"Serial": FakeSerial})
        try:
            with tempfile.TemporaryDirectory() as d:
                receipt = sc.capture_serial("COM10", Path(d) / "stream.bin",
                                           max_bytes=20, duration=2)
                self.assertEqual((Path(d) / "stream.bin").read_bytes(), b"fixture")
                self.assertEqual(receipt["bytes"], 7)
        finally:
            sc.serial = original
        self.assertEqual(calls[0][0], "open")
        self.assertEqual(calls[0][1]["port"], "COM10")
        self.assertFalse(calls[0][1]["rtscts"])
        self.assertFalse(calls[0][1]["xonxoff"])
        self.assertEqual(calls[-1][0], "close")

    def test_serial_bounds_rejected_before_port_open(self):
        class MustNotOpen:
            def __init__(self, **kwargs):
                raise AssertionError("port must not be opened")
        original = sc.serial
        sc.serial = type("SerialModule", (), {"Serial": MustNotOpen})
        try:
            with self.assertRaises(ValueError):
                sc.capture_serial("COM10", Path("unused"), duration=31)
        finally:
            sc.serial = original

    def test_capture_exact_content_and_receipt(self):
        data = bytes(range(256)) * 3
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "capture.bin"
            receipt = sc.capture(io.BytesIO(data), path, max_bytes=1024, duration=2)
            self.assertEqual(path.read_bytes(), data)
            self.assertEqual(receipt["bytes"], len(data))
            self.assertEqual(receipt["sha256"], hashlib.sha256(data).hexdigest())
            self.assertTrue(receipt["complete"])
            self.assertEqual(json.loads(path.with_suffix(".bin.json").read_text()), receipt)

    def test_capture_stops_at_byte_limit(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "limited.bin"
            got = sc.capture(io.BytesIO(b"abcdefgh"), path, max_bytes=5, duration=2)
            self.assertEqual(path.read_bytes(), b"abcde")
            self.assertFalse(got["complete"])

    def test_capture_refuses_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "existing.bin"
            path.write_bytes(b"keep")
            with self.assertRaises(FileExistsError):
                sc.capture(io.BytesIO(b"new"), path, max_bytes=10, duration=2)
            self.assertEqual(path.read_bytes(), b"keep")

    def test_replay_is_bounded_and_byte_exact(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "input.bin"
            path.write_bytes(b"replay-data")
            output = io.BytesIO()
            self.assertEqual(sc.replay(path, output, max_bytes=6), 6)
            self.assertEqual(output.getvalue(), b"replay")

    def test_invalid_bounds_rejected(self):
        for size, duration in [(0, 1), (sc.MAX_BYTES+1, 1), (1, 0), (1, sc.MAX_SECONDS+1)]:
            with self.subTest(size=size, duration=duration), tempfile.TemporaryDirectory() as d:
                with self.assertRaises(ValueError):
                    sc.capture(io.BytesIO(), Path(d)/"bad", max_bytes=size, duration=duration)
        with self.assertRaises(ValueError):
            sc.replay(Path("missing"), io.BytesIO(), max_bytes=sc.MAX_BYTES+1)

    def test_duration_stop_with_fake_clock(self):
        ticks = iter([0.0, 0.0, 0.0, 0.5, 1.0, 1.0])
        with tempfile.TemporaryDirectory() as d:
            got = sc.capture(io.BytesIO(b"abcdef"), Path(d)/"timed", max_bytes=20,
                             duration=1, clock=lambda: next(ticks))
            self.assertLessEqual(got["bytes"], 20)
            self.assertLessEqual(got["elapsed_s"], 1)


if __name__ == "__main__":
    unittest.main()
