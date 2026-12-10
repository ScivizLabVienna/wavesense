# Passive serial capture and offline radar stream classification

`serial_capture.py` supports bounded stdin capture and replay, plus optional
explicit-port collection through pyserial (`--port COM10`). The port path only
reads bytes; it does not enumerate ports, transmit, push, or configure hardware
signals. Install `pyserial` only if you intend to invoke that explicit port path.

`radar_classifier.py` analyzes saved newline-delimited JSON frame records. Each
valid record requires integer `seq` and numeric `timestamp_s`; optional `targets`
(non-negative integer) or `detections` (list) are accepted as lightweight frame
metadata. Output reports sequence gaps, duplicated/reordered records, malformed
lines, non-positive timestamp intervals, and the min/max positive frame interval.
It is an offline stream-integrity classifier, not a trained motion/activity model.

`hmmd_classifier.py` parses saved raw binary HMMD debug streams using the
research decoder contract (`AA BF 10 14`, 20 Doppler × 16 range values as
little-endian unsigned 32-bit words, `FD FC FB FA`). It handles arbitrary read
fragmentation, reports decoded frame count, rejects, skipped bytes and trailing
incomplete data, and emits range/Doppler raw-word aggregates. Try
`python hmmd_classifier.py capture.bin` for JSON or add `--text` for a report.
This is a wire-format decoder, not a motion/person classifier. The format has
no documented checksum or device sequence counter, so payload corruption and
actual frame loss remain unknown; words are not calibrated power/velocity.

## Example

```sh
python serial_capture.py capture capture.bin --port COM10 --baudrate 115200 --max-bytes 65536 --duration 5
python radar_classifier.py saved-frames.jsonl
python -m unittest discover -s . -p 'test_*.py' -v
```

All tests use fixtures/in-memory streams and do not access serial ports. Neither
the test workflow nor the classifier pushes or transmits data.
