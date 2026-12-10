# Iteration 3 — conditional sample-clock alignment
Date: 2026-12-10. Synthetic only, no boards connected or experimental transmission.

## Prior state and evidence
Read main README, all three docs and SDR reference experiment at main commit 3efda8f044debbe084c0c3d35eeb414593bced9f; read SDR branch README, feature and decoder implementations and previous feature results; starting SDR head 0de867deb65e3588a21e20f0873e1c55aceacbe3.
Rechecked the primary firmware header at [pinned upstream revision](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_proto.h). Ordinary receive blocks contain a local first sample index and count, not a host-clock timestamp. The reported sample rate is configuration metadata, not a measured oscillator rate. No paper-specific performance claim is used in this derivation.

## Model
Define x=(exclusive end sample index - anchor index)/nominal rate, y=(read-completion monotonic timestamp - anchor timestamp) in seconds. Assume y = a + b*x + d, where b is the sample period ratio (not RF carrier CFO), and d is a nonnegative transport delay between the modeled sample boundary and host receipt. A positive index gap must retain the true index; ambiguous boundaries, reset, gain or retune changes must split sessions upstream.
For independently established d in [L,U], the difference of two arrivals imposes
 (dy - (U-L))/dx <= b <= (dy + (U-L))/dx.
Intersect all pairs and a prior period-ratio range. Empty intersection rejects the session. For any requested sample boundary, intersect intervals projected from individual observations using the two feasible slope endpoints. This is a conservative outer interval, not a probability or exact optimal projection. The model assumes a constant affine rate and correct delay bounds across the fit. BigInt index and timestamp differences avoid absolute integer precision loss; relative spans are bounded and the calculation uses a 10 ns numerical guard, not a metrology guarantee.
Timestamp each actual completed host read on one monotonic clock. For multiple blocks delivered by one read, retain the shared arrival, including buffering of older blocks in the delay bound; do not generate fake per-block receive times. Separate hosts need an independently calibrated clock relation. This module is a batch calibration reference (O(n²) pairs, <=2048 observations), not an online USB driver or a real-time throughput benchmark.

## Reproduce
From repository root:
```sh
node research/sdr-sensing/clock-interval.mjs
```
The exact source functions executed in a JavaScript runtime before commit; Node CLI wrapper was not independently run. Seed 6121013. Five independent synthetic clocks with period errors -75,-30,0,45,95 ppm, nominal 250 kS/s. One observation every 0.25 s (subsampled index-time markers, not a claim about block delivery cadence). First 160 markers fit, next 80 per node held out; no held-out arrivals or ground truth given to prediction. Uniform independent delays 2–22 ms in the matched case; +/-200 ppm period prior. All eight assertions passed.
See [results](clock-interval-results.json).

| Scenario | Accepted nodes | Held-out absolute time coverage | Median absolute midpoint error |
|---|---:|---:|---:|
| Matched bounded delay | 5/5 | 400/400 | 0.336 ms |
| Unmodeled rising queue (+1 ms/marker) | 0/5 | N/A | N/A |
| Hidden constant extra delay (+30 ms) | 5/5 | 0/400 | 30.109 ms |

Matched case median interval width 1.344 ms, max 2.512 ms; naive arrival-as-acquisition median error 11.609 ms. Pairwise relative timing median error 0.427 ms across 800 node pairs in held-out markers. The constant-delay case uses the same extra delay on all nodes, so relative errors largely cancel in that specific test; independent extra delays would not cancel. A separate exact shift assertion verifies that +30 ms to all arrivals moves the whole inferred interval by +30 ms. The estimator cannot distinguish an offset in acquisition time from constant unknown latency. These are one deterministic favorable synthetic fixture and two negative controls, not physical measurements, uncertainty coverage certification, calibrated acquisition timestamps or demonstrated RF synchronization.

## Physical falsification gate
1. Confirm on each actual board and firmware build that index increments correspond to elapsed ADC/decimated sample time even across buffer overruns. Retain the block header and arrival time; validate known lost samples against an independent timed reference.
2. Use a consented, authorized shared receive-only observation or shielded conducted bench reference with independently known event timestamps. No experimental RF transmission. Measure timing residuals and delay envelopes per node under separate and concurrent USB load, including batched reads, CPU contention and reconnect.
3. Fit on one session, validate against independent shared events in later sessions. Report absolute and pairwise errors, empirical coverage, rejected segments and extrapolation horizon. Check time-varying drift and device-specific constant delays. Until bounds are verified, mark alignment uncalibrated; never treat host arrival as acquisition time.
4. Only then evaluate asynchronous SDR feature association with radar events. No phase-coherent cross-node combination, bistatic ranging or RF Doppler calibration follows from this sample-clock model.

Next increment: a reference-free RF power confounding diagnostic with independent gain and common illumination variation, or reference-event calibration if suitable measured data become available. No raw recordings stored.
