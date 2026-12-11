# Iteration 8 — end-to-end CS16 diagnostic replay
2026-12-10. No board connected, no RF control, no physical measurements.

## Starting point and primary sources
Read current main README, HANDOVER, three docs and SDR reference experiment at main 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Reviewed SDR README, clock, spectral, burst and floor audits and decoder/FFT/interval source at starting branch head 09572d589807f99b1246c257532a403cb9897cef. Rechecked upstream at revision [25f7c167bd8878c2453559e6fe7dffbefbfb4339](https://github.com/cyber-murmel/zsdr/commit/25f7c167bd8878c2453559e6fe7dffbefbfb4339):
- [Protocol header](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_proto.h): ordinary bulk-IN blocks, little-endian I/Q, local sample index. No shared acquisition timestamp.
- [osmosdr documentation](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst), blob f9f49badb9b813956564f1f9c8598629a0c79600: lists 125 kS/s as an available configured mode, and warns that settings changes restart streaming. Upstream claims are not our own measurements.
- [Gain documentation](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md), blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa: fixed receive gain on S3 depends on the RF test library; the documented no-RFTEST build instead uses hardware AGC. **Do not assume fixed gain in an RX-only build.** Verify effective build and RX-only enforcement independently; if gain is unknown or changes, abstain from calibrated attenuation. Do not enable TX to obtain fixed gain. No new paper-specific claim.

## Integrated replay
[Implementation](cs16-feature-replay.mjs) imports the existing strict ordinary EBLK decoder and the existing 256-sample Hann FFT. It adapts the previous floor-bounded interval formula with smaller, explicitly synthetic thresholds. Feed aligned block bytes in arbitrary chunks to createReplay(emit), then finish(). No device control, file collection or USB driver. A session must have one externally verified configuration, device and clock; reopen on settings change/reset. Keep original headers locally. Do not use a flattened zero-filled CS16 recording. The input here is generated entirely in memory.

Use exact BigInt sample indices. Each segment begins at its first observed sample. Window 2048 samples, 8 tiles of 256, nominal 125 kS/s (16.384 ms per window, 488.28125 Hz bin spacing). Split blocks across window and tile boundaries; process only complete tiles. A quantified forward gap preserves the index; a flag without quantified loss flushes pending evidence as unavailable and starts a new segment. Full missing windows can be emitted as compact gap records (no large gap allocation). A trailing partial window or ambiguous pending window emits no ratio. Do not interpret an unavailable interval as zero. Decoder rejects malformed/unsupported transport; prior emitted records remain valid only conditional on the original input assumptions. No checksum or calibrated clipping detector.

Per tile use the prior signal/reference/guard bands (27–33, 38–42, 35–37 plus 43–45). Require at least 4 complete tiles, at least 3 passing guard and lower reference bound .003; floor [0,.0001] and absolute power error .0001 in normalized units, ratio normalized by .09/.01. All thresholds and bands are chosen for the fixture only, not a physical reference. Bound median observed-tile ratio using separate monotone lower/upper bounds, conditional on correct calibration and reference selection. Band power is diagnostic, averaged over complete non-numerically-clipped tiles including guard-rejected tiles. A numerically clipped complete tile rejects the whole window. Clipping in an incomplete tile is not checked; true ADC clipping may occur before CS16 full scale. Guard failure counts are retained even when the status is insufficient_reference. All output explicitly sets sourceIdentityVerified, clockCalibrated and geometryEnabled false. This is not a calibrated probability or target attenuation estimate.

## Reproduce
From repository root:
```sh
node research/sdr-sensing/cs16-feature-replay.mjs
```
Executed exact imported function bodies and new functions twice in a JavaScript runtime and again after reading back committed source/results; all 1100 assertions passed and numerical results matched exactly. Node CLI/import wrapper was not independently run: container git ls-remote failed DNS resolution for github.com. No live throughput or timing benchmark. Seed 6121019, 40 phase/noise draws per condition, 360 synthetic main windows; common draws paired across conditions. Each case also has a one-sample sentinel to advance the index and verify partial-tail abstention. Quantized CS16 tones at integer bins 30 and 40, nominal amplitudes .3 and .1, deep fade signal .003, additive DC and bounded component noise. Clustered loss removes one tile; scattered loss removes 16 samples from every tile. Bursty case alternates active and inactive tiles. Adjacent interference at bin 36; cochannel constructive tone doubles reference amplitude. Test fixtures also check numeric clipping, exact >2^53 index, fragmentation invariance down to single-byte reads, ambiguous flags, truncation and a compact million-window gap. [Results](cs16-feature-replay-results.json).

| Condition | Intervals /40 | Conditional latent ratio covered /40 | Mean complete tiles |
|---|---:|---:|---:|
| Clean | 40 | 40 | 8 |
| Clustered loss | 40 | 40 | 7 |
| Scattered loss | 0 | 0 | 0 |
| Matched bursts | 40 | 40 | 8 |
| Deep fade | 40 | 40 | 8 |
| Absent reference | 0 | 0 | 8 |
| Adjacent interference | 0 | 0 | 8 |
| Cochannel interference | 40 | 40 | 8 |
| Numeric clip | 0 | 0 | 8 |

Cochannel case correctly bounds a conditional ratio of .25 but the true target factor remains 1. This is an apparent -6.02 dB change without a target. Every deep-fade interval has a zero lower bound; no log of zero or false precise dB estimate. Coverage counts are not confidence levels or measurements; fixtures deliberately use integer-bin tones and a generous matched error bound. Scattered loss is not evidence of no motion. The compact gap test is a correctness test, not a throughput or resource benchmark.

## Hardware handoff and next decision
Keep geometric fusion disabled. Add a configuration/session envelope with upstream firmware hash, device pseudonym, gain/AGC state, tuning, rate, local read-completion timestamps and independently calibrated clock uncertainty. An externally verified receive-only mode and capture of original headers are prerequisites. Do not record communications payloads or upload captures. Independently validate floor/gain/clip response and in-band reference identity with authorized receive-only or shielded conducted observations. Compare receiver features and radar-only vs fused on held-out consented sessions. No assumed waveform, bistatic range, coherent nodes or direct Doppler observation. Next: test feature validity under within-window gain changes, metadata loss, and transport-time bounds before live integration.

Only SDR branch and track-specific files edited.
