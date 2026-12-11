# SDR sensing — iteration 1: sample timeline and receive-only feature baseline
Date: 2026-12-10. No board connected; no device data or transmissions. Main branch read before this iteration. Track-specific branch only.

## Upstream audit and mode choice
Primary documentation inspected today:
- [Project and safety notice](https://github.com/cyber-murmel/esp-sdr-zephyr).
- [ESP32-S3 VITA 49.2 mode](https://github.com/cyber-murmel/esp-sdr-zephyr/blob/main/apps/vrt_49_2/doc/s3.rst).
- [Snapshot modes](https://github.com/cyber-murmel/esp-sdr-zephyr/blob/main/doc/samples/snapshots.md).
- [USB SDR mode](https://github.com/cyber-murmel/zsdr/blob/main/apps/osmosdr/README.rst).
- [Transport comparison](https://github.com/cyber-murmel/zsdr/blob/main/doc/samples/transports.md).
Some old project URLs now resolve to zsdr. These are mutable main documentation links, not a pinned firmware version. Pin exact upstream commit and build configuration before deploying.

The VITA S3 mode documents raw 1404-complex-sample snapshots at 16 MS/s: one snapshot spans 87.75 microseconds. Its documented example delivers 0.204 MS/s on average, implying about 1.275% sample-time coverage at nominal 16 MS/s, even with no reported packet-counter gaps. A contiguous snapshot alone has nominal Fourier bin spacing about 11.4 kHz; a 10 Hz Doppler tone advances only about 0.0055 rad across it. This does not rule out specialized sub-bin or referenced estimation, but does rule out assuming a continuous raw stream or direct fine Doppler FFT from concatenated snapshots. Device timestamps and reported lost samples are essential.

The current upstream osmosdr mode reports contiguous lower-rate I/Q on XIAO ESP32S3 (e.g. 250 kS/s CS16 in a 60-second upstream test; 500 kS/s at 8-bit in shorter tests). The device block header carries sample index; dropped samples and setting changes can cause gaps. This is a more promising *candidate* for narrowband receive-only temporal power and later reference-aware Doppler features than unreferenced raw snapshots, not proof it works with our boards. Its bandwidth is correspondingly narrower; it does not yield full-channel Wi-Fi capture or multipath delay resolution. A 250 kS/s CS16 stream costs 1 MB/s of payload per node, 5 MB/s for five, 18 GB/hour if stored continuously; USB overhead and shared-bus capacity still need validation. Start at 125 kS/s if the available authorized signal fits, fixed gain, with per-node local acquisition and timestamp/quality metadata. Do not equate reported sample continuity with inter-node synchronization. Do not enable TX; validate a receive-only build and respect upstream restrictions on radiative tests. Upstream results are not Wavesense measurements.

## Executable experiment
Run from repository root:
```sh
node research/sdr-sensing/gap-aware-power.mjs
```
Original code; no firmware copied. The input is a **normalized adapter contract**, not an EBLK or VITA packet parser: ordered blocks with decimal-string firstSample and an unpadded interleaved little-endian signed 16-bit I/Q Uint8Array. Strip transport headers and preserve validity metadata before passing blocks; never infer missing-sample flags from a plain zero-filled file. Use one device/clock/configuration per session; split on reset, gain or retune. Record actual sample rate, ADC full scale, clipping/overrange flags, gain, receiver ID and clock alignment independently. The default clip code and scale are synthetic assumptions, not confirmed ADC code mapping. Current implementation is batch and bounded by maxWindows, not optimized or benchmarked for streaming.

Features per 20 ms nominal sample-index window:
- observed mean I²+Q² and centered power (subtract complex mean contribution; may remove legitimate near-DC signal, so retain both);
- observed coverage, clipping fraction, validity flag;
- explicit missing windows with null power; no geometric inference.
The zero-filled estimate is emitted only as a diagnostic comparator, never as valid evidence. Reject windows below 80% coverage or with clipping; this threshold is provisional and not calibrated. Keep the 64-bit time index exact using BigInt. Windows are relative to the first observed block, and final incomplete windows are omitted.

Seed 61210, 125 kS/s, 100 windows each, artificial 7 kHz complex tone with bounded noise, plus separate 5 Hz amplitude-modulation case. Deliberate full and partial block drops, 84% overall coverage, 80 valid windows. Results in gap-aware-power-results.json. All assertions passed when executing the same source functions in a JavaScript runtime. No independent hardware test or Node CI run.
- Static case: observed-power CV 0.061% among valid windows versus zero-filled CV 36.57% over all nominal windows. The latter is a deliberate naive comparator with a different accepted set, not a fair classifier accuracy comparison. Loss-correlated dips can be mistaken for motion.
- Modulated case: valid-window observed-power RMSE 0.000987 versus zero-filled all-window RMSE 0.033606 (normalized power units; unequal evaluation sets). Missing data cannot be recovered; nonrandom gaps can bias even accepted windows. No motion detection rate, Doppler accuracy or localization is inferred.
- Tests: exact >2^53 sample index, overlap/reset rejection, incomplete I/Q rejection, coverage gates, missing nulls, clipping and bounded gaps.

## Next increment
Implement version-pinned RX-only block adapter for one actual upstream mode and tests for header byte order, malformed counts, explicit gap/reset/overrange flags. Then test receiver clock fits and real-power feature confounding from gain and illumination variation. To enable SDR fusion, need consented recordings from authorized signals with calibrated gains and surveyed geometry; establish whether any receiver features improve held-out radar-only tracking. No bistatic path or cross-node phase constraint is currently justified.

## Iteration 2 — pinned ordinary CS16 receive-block decoder (2026-12-10)

Upstream `cyber-murmel/zsdr` (formerly esp-sdr-zephyr), pinned to [25f7c167bd8878c2453559e6fe7dffbefbfb4339](https://github.com/cyber-murmel/zsdr/commit/25f7c167bd8878c2453559e6fe7dffbefbfb4339). Inspected [wire protocol header](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_proto.h) (blob be2cad59edd1b75a5c44fbe17231503075523d8a) and [host reader](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/tools/zsdr_usb.c) (blob d192281bc7288c1f804f462a2b6dfa081136771b); confirmed both blobs at the pinned commit. The protocol is fixed-size 4096-byte bulk-IN blocks with a 16-byte little-endian header: magic EBLK, uint16 flags, uint16 complex-pair count, uint64 first sample index. Ordinary CS16 blocks contain at most 1020 complex pairs. Only ordinary receive mode is supported by this adapter; test, burst, 4-bit, 8-bit, channel and trigger/segment modes are rejected. No hardware control commands are implemented.

**Critical ingestion issue:** the upstream host reader's ordinary RX file output inserts zero samples for forward index gaps. Such files alone cannot distinguish lost samples from genuine zero-valued observations. Preserve raw block headers before the upstream flattening step or provide an equivalent independently verified gap sidecar. A zero-filled .cs16 file is not valid input for continuity-sensitive sensing by itself.

The new host-only adapter emits normalized CS16LE blocks compatible with the iteration-1 feature interface, plus gap counts, gap/overflow flags and explicit ambiguous-boundary metadata. Callers must partition feature windows on segmentBoundary, retune, gain/rate change, device restart and any unverified clock reset; do not concatenate these segments. Positive index jumps are explicit missing samples; an unflagged jump is separately counted. A flag with no quantifiable gap is treated as an ambiguous boundary. First-block pre-capture loss is unknown. Backward/overlapping indices, unknown modes, bad headers and truncated blocks close the decoder; reopen only with a known aligned capture and fresh session identity. It intentionally does not scan for magic inside I/Q payloads. There is no checksum verification, so plausible corrupted headers/payloads cannot always be detected. Host USB acquisition, receive-only firmware enforcement, physical sample-rate verification and session management remain to be implemented.

Reproduce from repository root:

```sh
node research/sdr-sensing/zsdr-cs16-decoder.mjs
```

The exact decoder and test functions were executed in a JavaScript runtime: 312 assertions passed across 14 input chunk sizes (including single-byte fragmentation); five synthetic blocks contain 1047 observed samples and 10 known missing samples, plus an ambiguous boundary. Tests include signed I/Q endian order, padding exclusion, index precision above 2^53, invalid mode/size rejection, overlap/reset and truncation. No actual USB input or Node CLI test was performed during this iteration. Results: [zsdr-cs16-decoder-results.json](zsdr-cs16-decoder-results.json).

At 250 kS/s with full 1020-pair blocks, each node requires approximately 1.004 MB/s application-level framed data, or 5.020 MB/s for five. These are arithmetic lower-bound estimates for full blocks, excluding USB overhead and short/padded blocks; not measured sustained rates. The header has no separate absolute timestamp or clipping flag. Sample index gives the local nominal sample timeline, not a shared clock, and payload clipping detection requires calibrated scale. Record actual read-arrival monotonic times separately.

Next: calibrate sample-index-to-host-time mapping with bounded transport latency and independent drift; test biased/asymmetric buffering and unobservable timing offsets. No radar-SDR geometric fusion until clock and actual RF observations are validated.
