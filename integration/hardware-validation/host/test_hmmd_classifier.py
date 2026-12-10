"""Synthetic tests for the HMMD streaming decoder; no board access."""
import importlib.util
import unittest
from pathlib import Path

_PATH = Path(__file__).parent / "hmmd_classifier.py"
_SPEC = importlib.util.spec_from_file_location("hmmd_classifier", _PATH)
hmmd = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(hmmd)


def make_frame(seed=0):
    payload = bytearray(hmmd.FRAME_BYTES)
    payload[:4] = hmmd.HEADER
    for d in range(hmmd.DOPPLERS):
        for r in range(hmmd.RANGES):
            value = (seed + d * 100 + r)
            offset = 4 + 4 * (d * hmmd.RANGES + r)
            payload[offset:offset+4] = value.to_bytes(4, "little")
    payload[-4:] = hmmd.TRAILER
    return bytes(payload)


class HmmdTests(unittest.TestCase):
    def test_every_two_chunk_frame_split_matches_research_decoder(self):
        frame = make_frame(0x80000000)
        for split in range(len(frame) + 1):
            with self.subTest(split=split):
                decoder = hmmd.DebugDecoder()
                got = decoder.push(frame[:split]) + decoder.push(frame[split:])
                self.assertEqual(len(got), 1)
                self.assertEqual(got[0]["raw"], frame)
                for d in (0, 7, 19):
                    for r in (0, 3, 15):
                        self.assertEqual(got[0]["power"][r*20+d], 0x80000000+d*100+r)
                self.assertEqual(got[0]["index"], 0)

    def test_realistic_fragmentation_garbage_bad_frame_and_embedded_header(self):
        first, second = make_frame(10), make_frame(200)
        # A header inside payload must not desynchronize a valid fixed-length frame.
        first = first[:400] + hmmd.HEADER + first[404:]
        bad = bytearray(make_frame(50)); bad[-1] ^= 0x01
        stream = b"noise" + first + bytes(bad) + second + hmmd.HEADER[:3]
        decoder = hmmd.DebugDecoder()
        frames = []
        sizes = [1, 7, 31, 512, 3, 97, 1024, 2, 409, 64]
        pos = 0
        i = 0
        while pos < len(stream):
            end = min(len(stream), pos + sizes[i % len(sizes)])
            frames.extend(decoder.push(stream[pos:end]))
            pos = end; i += 1
        self.assertEqual(len(frames), 2)
        self.assertEqual([x["index"] for x in frames], [0, 1])
        self.assertGreaterEqual(decoder.rejected, 1)
        self.assertEqual(decoder.pending, hmmd.HEADER[:3])
        self.assertEqual(decoder.frames, 2)

    def test_classifier_reports_loss_unknown_and_frame_aggregates(self):
        result = hmmd.classify_bytes([make_frame(0), make_frame(100)])
        self.assertEqual(result["frames"], 2)
        self.assertEqual(result["classification"], "decoded_unclassified")
        self.assertEqual(result["loss"], "unknown")
        self.assertEqual(result["samples"], 640)
        self.assertEqual(result["max_raw_power"], 2015)

    def test_no_decodable_frame_is_unknown(self):
        result = hmmd.classify_bytes([b"garbage"])
        self.assertEqual(result["classification"], "unknown")
        self.assertIsNone(result["mean_raw_power"])
        self.assertEqual(result["loss"], "unknown")


if __name__ == "__main__":
    unittest.main()
