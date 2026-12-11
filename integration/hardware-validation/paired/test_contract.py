import unittest

from contract import ContractError, pair_records, transport_stats, validate_record


def row(modality="radar_uart", sequence=0, **changes):
    value = {"schema": "paired-node/v1", "node_id": "node-a", "boot_id": "boot-1",
             "modality": modality, "sequence": sequence,
             "receipt_start_ns": 100, "receipt_end_ns": 120,
             "payload": {"synthetic": True}}
    value.update(changes)
    return value


class ContractTests(unittest.TestCase):
    def test_pair_only_same_node_and_boot_and_preserve_unknowns(self):
        rows = [row(), row("sdr_iq", node_id="node-a"),
                row("sdr_iq", boot_id="boot-2"), row(node_id="node-b")]
        frames = pair_records(rows)
        self.assertEqual(len(frames), 3)
        complete = next(p for p in frames if p.boot_id == "boot-1" and p.node_id == "node-a")
        self.assertIsNotNone(complete.radar)
        self.assertIsNotNone(complete.sdr)
        self.assertIsNone(complete.radar["acquisition_start_ns"])
        self.assertIsNone(complete.radar["clock_uncertainty_ns"])
        self.assertIsNone(complete.radar["gap"])
        self.assertIsNone(complete.synchronized)
        self.assertIsNone(next(p for p in frames if p.boot_id == "boot-2").radar)

    def test_latest_sequence_selected_per_node_boot_modality(self):
        got = pair_records([row(sequence=1), row(sequence=3), row(sequence=2)])
        self.assertEqual(got[0].radar["sequence"], 3)

    def test_conflicting_duplicate_is_rejected(self):
        with self.assertRaisesRegex(ContractError, "conflicting duplicate"):
            pair_records([row(sequence=4), row(sequence=4, payload={"different": True})])

    def test_rejects_bad_envelopes(self):
        bads = [row(schema="future"), row(node_id=" "), row(boot_id=None),
                row(modality="wifi_csi"), row(sequence=-1), row(sequence=True),
                row(receipt_start_ns=9, receipt_end_ns=8), row(acquisition_start_ns=5, acquisition_end_ns=4),
                row(clock_uncertainty_ns=-1), row(validity="maybe"), row(gap=0)]
        for bad in bads:
            with self.subTest(bad=bad), self.assertRaises(ContractError):
                validate_record(bad)

    def test_sequence_gaps_are_per_modality_and_unknown_flags_stay_unknown(self):
        rows = [row(sequence=1), row(sequence=4), row("sdr_iq", sequence=2),
                row("sdr_iq", sequence=3, gap=True, overflow=False)]
        stats = transport_stats(rows)
        self.assertEqual(stats["by_modality"]["radar_uart"]["sequence_gaps"], 2)
        self.assertEqual(stats["by_modality"]["sdr_iq"]["sequence_gaps"], 0)
        self.assertEqual(stats["unknown_gap"], 3)
        self.assertEqual(stats["unknown_overflow"], 3)
        self.assertIsNone(stats["receipt_bytes"])
        self.assertIsNone(stats["throughput_bytes_per_s"])

    def test_metadata_is_not_asserted_from_receipt_time(self):
        item = validate_record(row())
        self.assertNotEqual(item["receipt_start_ns"], item["acquisition_start_ns"])
        self.assertIsNone(item["sample_index"])
        self.assertIsNone(item["reference_slot"])
        self.assertIsNone(item["calibration_epoch"])


if __name__ == "__main__":
    unittest.main()
