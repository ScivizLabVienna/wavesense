# Literature transfer audit 17 — silent corruption before fusion (2026-12-11)

Read main README, all three docs, placement-diagnostic and room10m results; own prior reference-sampling, label-free occupancy, session-conformal, asynchronous-transfer and RD-interference reports. Existing literature-audit branch continued; no changes to other tracks or main. This increment investigates a prerequisite for trustworthy uncertainty: the serial payload itself.

## Primary sources and implementation audit

- [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor): debug frame has four-byte header AA BF 10 14, 1280 payload bytes in Doppler-major order (20 groups of 16 four-byte squared amplitudes), four-byte tail FD FC FB FA; little endian, nominal 0.7 m gates and default 115200 baud. No checksum, sequence counter or acquisition timestamp is specified in this frame layout. This is documentation for HMMD, not a verified capture on our exact S3KM1110 firmware. Vendor motion detection accuracy, refresh period and raw tensor cadence must not be conflated.
- Third-party [hmmd_mmwave_sensor_async 0.1.0](https://docs.rs/crate/hmmd_mmwave_sensor_async/0.1.0), release listed September 13, 2026; [debug decoder source](https://docs.rs/hmmd_mmwave_sensor_async/latest/src/hmmd_mmwave_sensor_async/report_debug_mode.rs.html). MIT per package docs; source decodes uint32 little endian in the documented order. README warns debug parsing is broken because of an expected command ID, but displayed source already sets CommandID::None. This is an inconsistency, not proof either that current parser works or that it fails. Docs also warn about absent timeouts and ESP32-C3-specific dependencies. Not built, installed, or tested on hardware; no code copied.
- Zaikin, [Experimental Two-Plane Monopulse SDR Radar with Pulse Compression and Doppler Processing on ADALM-PLUTO](https://doi.org/10.2528/PIERB26090708), PIER B 120, pp. 65–83, December 2, 2026. Publisher abstract reviewed. Active 2.4 GHz coherent full-duplex modified dual-channel ADALM-PLUTO, known 1 ms chirps at 30.72 MHz, matched filtering and two-plane monopulse. Five outdoor experiments plus separate cell-level false-alarm and four stationary-target detection measurements; independent position reference absent, so coordinates and trajectories qualitative. Numeric localization accuracy not established by that abstract. No author code verified by focused search, full article not inspected. Transfer explicit buffer timing and independent reference checks only; neither its angular aperture nor active waveform is available on Wavesense receive-only ESP SDR. Do not reproduce its transmit experiments on ESP.
- Xue et al., [Communication-Efficient Asynchronous Fusion for Multi-Radar Systems via State and Covariance Projection](https://doi.org/10.3390/electronics15020458), January 21, 2026. Publisher HTML abstract and model section reviewed: 100 Monte Carlo runs, five simulated heterogeneous radar trackers, time offsets up to 37.5 ms, authors report ~66% range and ~31% radial velocity RMSE reductions versus average individual tracker. Uses local state/covariance and known measurement times, including angular states; independence is required for information-form optimality. No author code verified or method reproduced. Does not establish tolerance to corrupt unchecksummed raw frames or unobserved acquisition times. Transfer explicit timestamp/covariance provenance, not metrics.
- November leads arXiv:2611.30221 and 2611.14225 found via mirrors but primary endpoints inaccessible; remain unverified. No new claims adopted from them.

## Reproduce

```sh
node research/literature-audit/uart-integrity-audit.mjs > /tmp/uart-integrity-results.json
diff -u research/literature-audit/uart-integrity-results.json /tmp/uart-integrity-results.json
```

[Code](uart-integrity-audit.mjs), [results](uart-integrity-results.json). Seed 2026121104. Original function twice, exact fetched committed source twice; all four JSON outputs identical. 81,956 assertions per execution. Executed in available JS runtime, Node CLI and shell diff not independently executed.

Eight synthetic frames: background integer values 20–80, one randomly positioned peak 10000–10999. Enumerate every single payload-bit flip (81920 cases) and every single payload-byte deletion or insertion of fixed byte 0x55 (20480 cases), latter followed by an intact frame. This is a fault-injection grid, not a probability distribution of observed UART faults. The simple batch scanner checks header and tail at fixed offsets; it is not a streaming production parser.

| Fault family | Cases | Structurally accepted corrupted frame | Argmax changed |
|---|---:|---:|---:|
| Lowest payload byte bit flip | 20480 | 20480 | 0 |
| Second byte bit flip | 20480 | 20480 | 5104 |
| Third byte bit flip | 20480 | 20480 | 20416 |
| Highest byte bit flip | 20480 | 20480 | 20416 |

All 81920 substitutions preserve framing; 45936 (56.1%) change the maximum bin. A deliberately arbitrary power cap of 20000 rejects 43528 corrupted frames and 43384 peak-changing faults, leaving 2552 peak-changing faults accepted. It also rejects all eight high-power valid controls (40000); not a recommended fixed threshold. No cap rejects the original eight low-power fixtures. A peak-bin change is NOT a measured false target or localization error. All 20480 insertion/deletion cases reject the malformed frame and recover the following intact frame in this particular fixture. Not a universal resynchronization guarantee (arbitrary payload can contain magic byte sequences). A separate valid embedded-marker test passes. No UART parity/framing/overrun hardware errors simulated.

CRC32 standard check vector tested. A checksum generated at the ESP/host after the UART receive boundary verifies the subsequent transport, not integrity of the sensor-originated bytes. Single payload-bit corruption can become an entirely valid different power tensor; no deterministic decoder can distinguish every such pair without extra information. The ideal 8N1 wire time 111.806 ms yields at most 8.944 frames/s at 115200 baud for 1288 bytes, excluding all other traffic. Not new measured throughput; same bound as prior main docs.

## Ranked physical falsification protocols

1. High: capture local raw bytes plus firmware/version, UART error flags where supported, monotonic first/last-byte times, host buffer overruns and observed interframe intervals. Verify actual frame layout, ADC scaling and Doppler labels independently. Do not claim that frame completeness establishes valid measurements. Test known synthetic injected byte faults through the acquisition software (offline, no RF transmission).
2. High: implement fixed-length framing and bounded resynchronization, independent source identity and local sequence counters, invalid/missing frame states, and a checksum at the earliest controllable boundary. Keep UART-origin integrity explicitly unknown unless sensor supplies a checksum or independent validation. Host-local counters cannot detect every sensor-side loss.
3. Medium: measure empirical power distribution and saturation with independent empty-room and controlled-reflector captures. Compare calibrated quality flags and robust cross-sensor consistency against raw peak selection on held-out faults plus real valid high-power events. Preserve raw local data; do not zero-fill invalid tensors, which would be interpreted as negative evidence. Require confidence degradation on rejected frames.
4. Medium: measure acquisition-to-host latency with a shared physical reference event; do not subtract a constant wire duration and assume the sensing interval is known. Compare receiver-specific residuals with independent reference.

No SDR geometry enabled, no transmit action, no personal data, no physical accuracy or real-time measurements. This experiment intentionally isolates digital integrity, not RF interference, and does not change any detector or production implementation.
