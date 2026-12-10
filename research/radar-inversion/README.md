# Radar inversion — wire protocol audit (2026-12-10)

## Verified documentation, not measured firmware

Primary module-vendor source: [Waveshare HMMD mmWave Sensor wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), sections "Communication Protocol", "Module Report Data / Debug Mode", "Terminology Explanation", and "Detection Range". Checked 2026-12-10. This verifies the *documented* working tensor shape for this module, not that every S3KM1110-based board or firmware revision behaves identically.

| Field | Vendor documentation | Remaining uncertainty |
|---|---|---|
| Header | AA BF 10 14 | Verify firmware and actual stream |
| Payload | 20 Doppler × 16 range gates × 4 bytes, squared amplitude | Actual scaling, saturation, clutter processing |
| Byte and axis order | Little-endian; all 16 range gates for each Doppler index | Verify with a controlled reflector; signed velocity order unknown |
| Trailer | FD FC FB FA | No checksum documented |
| Range gate | 70 cm | Bin centers, response width and absolute offset unmeasured |
| UART | 115200 baud default; one stop bit, no parity | Actual device and mode-specific throughput |
| Wall mounting | Vendor states horizontal and pitch ±45° in default configuration | Directional response and range-dependent detection not calibrated |

Each documented frame is 1288 bytes. Assuming 8N1 with no gaps, a frame needs 111.806 ms, hence a ceiling of 8.944 frames/s per UART at 115200 baud. This is inconsistent with treating the vendor's 100 ms general refresh specification as a sustained debug tensor rate. Measure actual debug interarrival intervals and byte loss, including whether another baud rate is supported; do not assume 10 Hz or synchronized acquisition.

The existing simulation uses ±60° azimuth, ±45° elevation and a hypothetical 0.2 m/s Doppler bin. The vendor's default wall-mount envelope is narrower than the simulated azimuth; neither an angular gain function nor Doppler velocity calibration is established. Distinguish vendor envelope from a hard cutoff in an inverse model.

## Implementation and test

```sh
node research/radar-inversion/test-debug-decoder.mjs
```

The dependency-free streaming decoder preserves the exact frame bytes and transposes the documented Doppler-major wire sequence to the range-major indexing used by the existing simulator. It reads raw 32-bit words as unsigned, retaining bit patterns; it does not infer a power conversion or Doppler bin sign. It buffers incomplete headers/frames and counts rejected candidate headers and skipped bytes. Its frame index is host-local, not an on-device sequence counter.

Executed 1,298 synthetic cases in a JS runtime: every two-chunk split of a 1,288-byte frame plus nine chunk sizes on a mixed stream with garbage, embedded framing magic, bad trailer, truncated frame and partial header. The synthetic expected values include high-bit words. All passed. These are unit tests, not validation of live parsing. A header/trailer collision can still yield a false valid frame; no payload checksum is documented, so corrupted payloads cannot be reliably detected. Timestamp at receipt, track loss externally, and retain raw bytes locally.

## Hardware gate

Capture firmware version and debug byte stream from each real unit. Compare raw shape/order with a reflector stepped over known ranges; separately use known inward/outward speeds to identify Doppler bin mapping, DC bin, wrapping and actual response. Measure empty-room static spectra and variation before fitting background models. Keep raw human recordings private. SDR remains excluded from the inverse model until independently validated.

## Independent synthetic scene check: static-background subtraction

Reproduce: `node research/radar-inversion/independent-scenes.mjs`. See [results](independent-scenes-results.json) including every frame/method/tolerance. Derived from the main room simulator (blob 7fd93fe471db065112a39b025cec9319775d5464). Executed in a JS runtime. Twelve newly seeded scene layouts, five frames each (60 frames, 120 target instances, including 60 stationary), independent randomized furniture positions and target positions/headings relative to the original hand-designed trajectories. Two scenes per regime: empty, empty with moved furniture, mixed, all stationary, changed clutter, and dropout. Twelve synthetic empty observations per scene collected before target entry; no truth used by inference. This is a new synthetic evaluation suite, not a held-out real room or independent physical forward model.

Compare raw peak baseline (threshold .42), height-column baseline (.68), and height-column with subtraction of the mean empty-room spectrum and a .04 power floor, replacing the near-zero Doppler attenuation. Also compare both column methods at .55 as a prespecified sensitivity check. All other scoring and suppression constants unchanged; threshold .68 is carried over from main. The intervention changes *both* background subtraction and zero-Doppler handling, so the effect cannot be assigned uniquely to subtraction.

| Method | Matching tolerance | TP | FP | FN | Recall | Precision | F1 | Stationary recall |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Raw maxima | 1.25 m | 51 | 429 | 69 | 42.5% | 10.6% | 17.0% | 15.0% |
| Column | 1.25 m | 24 | 32 | 96 | 20.0% | 42.9% | 27.3% | 5.0% |
| Background + column | 1.25 m | 94 | 95 | 26 | 78.3% | 49.7% | 60.8% | 98.3% |
| Column | 0.75 m | 20 | 36 | 100 | 16.7% | 35.7% | 22.7% | 1.7% |
| Background + column | 0.75 m | 74 | 115 | 46 | 61.7% | 39.2% | 47.9% | 71.7% |

In the all-stationary regime at 1.25 m the original column baseline detected zero of 30 targets; the background variant matched 30 but emitted 49 false peaks (37.97% precision). This is a major remaining failure mode. Its matched mean absolute height error is 0.46 m for that regime; misses and false peaks are excluded from this statistic. At .55 the background variant increases overall recall to 93.3% at 1.25 m but precision falls to 38.9%; this is not selected as a production threshold.

The older high recall on fixed trajectories did not generalize to this suite. The new suite also intentionally contains more stationary targets and empty frames, so it is not an apples-to-apples comparison to the historical aggregate. Empty-room subtraction is promising as a *conditional* baseline: people already present in calibration may be subtracted, and changes in furniture, sensor gain, interference or coherent multipath can invalidate the baseline. Our additive power simulator is especially favorable to subtraction and does not model coherent cancellation, measured antenna patterns, or real firmware filtering. The earlier ±60° model was preserved for fair paired comparison, despite the vendor's narrower documented default wall-mount envelope.

Next iteration: factorial isolation of background subtraction vs Doppler notch, mismatch in gain/beam/pose, calibrated noise thresholds, and sparse joint inversion using a distinct synthetic forward model. Keep the newly introduced seeds fixed for regression; use fresh layouts for model selection and independent final evaluation. Do not treat this suite as physical validation or reuse its target truth for inference.
