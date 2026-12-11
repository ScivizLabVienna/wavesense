"""Synthetic, hardware-free tests for offline radar stream classification."""
import importlib.util
import unittest
from pathlib import Path

_PATH = Path(__file__).parent / "radar_classifier.py"
_SPEC = importlib.util.spec_from_file_location("radar_classifier", _PATH)
radar = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(radar)


class RadarClassificationTests(unittest.TestCase):
    def test_contiguous_stream_reports_explicit_timing(self):
        got = radar.classify_frames([
            '{"seq":10,"timestamp_s":1.0,"targets":1}',
            '{"seq":11,"timestamp_s":1.05,"targets":0}',
            '{"seq":12,"timestamp_s":1.15,"detections":[]}',
        ])
        self.assertEqual(got["classification"], "continuous")
        self.assertEqual(got["sequence_gaps"], 0)
        self.assertEqual(got["timestamp_interval_count"], 2)
        self.assertAlmostEqual(got["timestamp_interval_min_s"], 0.05)
        self.assertAlmostEqual(got["timestamp_interval_max_s"], 0.1)

    def test_sequence_gap_and_reordering_are_separate_counts(self):
        got = radar.classify_frames([
            '{"seq":1,"timestamp_s":0}', '{"seq":4,"timestamp_s":0.1}',
            '{"seq":3,"timestamp_s":0.2}', '{"seq":8,"timestamp_s":0.3}',
        ])
        self.assertEqual(got["classification"], "loss_or_reorder")
        self.assertEqual(got["sequence_gaps"], 6)
        self.assertEqual(got["duplicate_or_reordered_frames"], 1)

    def test_bad_line_and_nonpositive_timing_are_not_hidden(self):
        got = radar.classify_frames([
            '{"seq":1,"timestamp_s":1}', 'not-json',
            '{"seq":2,"timestamp_s":1}', '{"seq":3,"timestamp_s":0.5}',
        ])
        self.assertEqual(got["invalid_lines"], 1)
        self.assertEqual(got["timestamp_nonpositive_intervals"], 2)
        self.assertEqual(got["classification"], "timing_anomaly")

    def test_invalid_records_and_empty_input(self):
        self.assertEqual(radar.classify_frames([])["classification"], "empty")
        got = radar.classify_frames(['[]', '{"seq":true,"timestamp_s":0}', '{}'])
        self.assertEqual(got["frames"], 0)
        self.assertEqual(got["invalid_lines"], 3)


if __name__ == "__main__":
    unittest.main()
