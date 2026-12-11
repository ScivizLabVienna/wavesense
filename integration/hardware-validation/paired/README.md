# Synthetic paired-node transport fixture

This package defines a host-side envelope and transport checks for replay/testing only. It never opens serial ports, tunes radios, or asserts physical capabilities. See `contract.py`; run from this directory with `python -m unittest -v`.

Each record identifies schema, node, boot, modality (`radar_uart` or `sdr_iq`), independent sequence, and host receipt interval. Acquisition interval, clock uncertainty, SDR sample index, calibration/reference epochs, correlation group, gap/overflow, validity and payload are independent fields. Missing observations normalize to `null`/`unknown`; receipt timestamps are not acquisition/chirp time, and paired records do not imply shared clock or RF phase. Pairing is strictly same node+boot, selecting latest per modality without manufacturing missing data. Sequence discontinuities are reported, not equated with device-reported loss. Byte throughput remains unknown without measured byte counts and elapsed windows.

All checked inputs are synthetic. Board IDs/pins/baud, UART framing/cadence, concurrent SDR+UART behavior, radio references, queues, throughput, clocks, and physical performance remain unknown pending authorized measurement.
