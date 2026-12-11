"""Synthetic paired-node transport/metadata contract; no device I/O."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Mapping

SCHEMA = "paired-node/v1"
MODALITIES = frozenset({"radar_uart", "sdr_iq"})


class ContractError(ValueError):
    """Malformed or internally inconsistent contract record."""


def _required(record: Mapping[str, Any], key: str) -> Any:
    if key not in record:
        raise ContractError(f"missing required field: {key}")
    return record[key]


def _nonempty(value: Any, name: str) -> None:
    if not isinstance(value, str) or not value.strip():
        raise ContractError(f"{name} must be a non-empty string")


def validate_record(record: Mapping[str, Any]) -> dict[str, Any]:
    """Validate envelope; optional/unknown sensor facts stay explicitly unknown."""
    if not isinstance(record, Mapping):
        raise ContractError("record must be an object")
    if _required(record, "schema") != SCHEMA:
        raise ContractError("unsupported schema")
    node = _required(record, "node_id")
    boot = _required(record, "boot_id")
    modality = _required(record, "modality")
    _nonempty(node, "node_id")
    _nonempty(boot, "boot_id")
    if modality not in MODALITIES:
        raise ContractError("modality must be radar_uart or sdr_iq")
    seq = _required(record, "sequence")
    if isinstance(seq, bool) or not isinstance(seq, int) or seq < 0:
        raise ContractError("sequence must be a non-negative integer")
    lo = _required(record, "receipt_start_ns")
    hi = _required(record, "receipt_end_ns")
    if any(isinstance(v, bool) or not isinstance(v, int) or v < 0 for v in (lo, hi)) or hi < lo:
        raise ContractError("receipt interval must be ordered non-negative integer nanoseconds")
    out = dict(record)
    out.setdefault("acquisition_start_ns", None)
    out.setdefault("acquisition_end_ns", None)
    out.setdefault("clock_uncertainty_ns", None)
    out.setdefault("sample_index", None)
    out.setdefault("calibration_epoch", None)
    out.setdefault("reference_slot", None)
    out.setdefault("reference_epoch", None)
    out.setdefault("correlation_group", None)
    out.setdefault("gap", None)
    out.setdefault("overflow", None)
    out.setdefault("validity", "unknown")
    out.setdefault("payload", None)
    for key in ("acquisition_start_ns", "acquisition_end_ns", "clock_uncertainty_ns", "sample_index"):
        val = out[key]
        if val is not None and (isinstance(val, bool) or not isinstance(val, int) or val < 0):
            raise ContractError(f"{key} must be non-negative integer or null")
    a, b = out["acquisition_start_ns"], out["acquisition_end_ns"]
    if a is not None and b is not None and b < a:
        raise ContractError("acquisition interval is reversed")
    if out["validity"] not in {"valid", "invalid", "unknown"}:
        raise ContractError("validity must be valid, invalid or unknown")
    for key in ("gap", "overflow"):
        if out[key] is not None and not isinstance(out[key], bool):
            raise ContractError(f"{key} must be true, false or null")
    return out


@dataclass(frozen=True)
class PairedFrame:
    node_id: str
    boot_id: str
    radar: dict[str, Any] | None
    sdr: dict[str, Any] | None

    @property
    def synchronized(self) -> None:
        """No cross-modality synchronization is inferred by this contract."""
        return None


def pair_records(records: list[Mapping[str, Any]]) -> list[PairedFrame]:
    """Group same-node/boot radar and SDR records; never invent missing modalities."""
    grouped: dict[tuple[str, str], dict[str, dict[str, Any]]] = {}
    for record in records:
        item = validate_record(record)
        key = (item["node_id"], item["boot_id"])
        mods = grouped.setdefault(key, {})
        previous = mods.get(item["modality"])
        if previous is None or item["sequence"] > previous["sequence"]:
            mods[item["modality"]] = item
        elif item["sequence"] == previous["sequence"] and item != previous:
            raise ContractError("conflicting duplicate modality sequence")
    return [PairedFrame(node, boot, mods.get("radar_uart"), mods.get("sdr_iq"))
            for (node, boot), mods in sorted(grouped.items())]


def transport_stats(records: list[Mapping[str, Any]]) -> dict[str, Any]:
    """Summarize synthetic transport facts only; unknown counters remain null."""
    valid = [validate_record(r) for r in records]
    result: dict[str, Any] = {"records": len(valid), "by_modality": {}, "unknown_gap": 0,
                              "unknown_overflow": 0, "receipt_bytes": None,
                              "throughput_bytes_per_s": None}
    for modality in sorted(MODALITIES):
        subset = [r for r in valid if r["modality"] == modality]
        seqs = sorted({r["sequence"] for r in subset})
        result["by_modality"][modality] = {"records": len(subset),
            "sequence_gaps": sum(max(0, b-a-1) for a, b in zip(seqs, seqs[1:])),
            "reported_gaps": sum(r["gap"] is True for r in subset),
            "reported_overflows": sum(r["overflow"] is True for r in subset)}
    result["unknown_gap"] = sum(r["gap"] is None for r in valid)
    result["unknown_overflow"] = sum(r["overflow"] is None for r in valid)
    return result
