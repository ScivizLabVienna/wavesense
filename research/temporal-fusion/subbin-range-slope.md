# Iteration 16 — sub-bin range slopes under calibration drift (2026-12-11)

Read main README, HANDOVER, docs/research, acquisition-calibration, experiment-log, room10m and temporal diagnostic (main tree 0e0b8c44c825c907d722a314da9c2ce59f094e4b); previous branch README and range-history source, results and report (parent 66846606927b47a0482ba099dfbfcabc9d8c4aa7). Standalone diagnostic; reference tracker unchanged.

## Reproduce

From repository root:

```sh
node research/temporal-fusion/subbin-range-slope.mjs > /tmp/subbin-range-slope-results.json
diff -u research/temporal-fusion/subbin-range-slope-results.json /tmp/subbin-range-slope-results.json
```

[Source](subbin-range-slope.mjs) blob 7d16c2742282291a9d39a2f0e1aa624b23dfddf4; [results](subbin-range-slope-results.json) blob 71fbddbb9f86df7dc904e8d609cee66dbaae7569. Two full corrected runs in V8 gave identical JSON, 7309 assertions each, committed source fetched and compared exactly. Node v22.16.0 exists but downloading committed source from raw.githubusercontent.com failed DNS; independent CLI execution not verified. An initial assertion incorrectly expected drift-tolerant confirmation of ideal 0.1 m/s motion; replaced with explicit negative control and a positive 0.25 m/s control. No algorithm thresholds were changed. No physical input.

Primary source rechecked: Guo et al., [DGRO: Doppler Velocity and Gyroscope-Aided Radar Odometry](https://doi.org/10.3390/s24206559), Sensors 24(20), 6559, 11 October 2024. Combines Doppler and position evidence in angle-resolved radar odometry with gyroscope, not stationary distributed range-Doppler power sensors. Only broad consistency principle transfers, no reproduction of their method or reported metrics. [Vendor protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) was inaccessible again; 16 x 20, 0.7 m gates and hypothetical 0.2 m/s Doppler spacing are inherited assumptions pending physical verification.

## Method and experimental design

48 fresh seeded synthetic scenes (two new layouts, two replicates, 12 regimes), 40 frames each (9.75 s span), 9600 generated signed residual power tensors, 32 masked. Three trailing windows of 4, 12, 24 frames span 0.75, 2.75, 5.75 s. All methods share frames. Independent random constant range offsets (Gaussian 0.08 m SD) and linear drift (uniform +/-0.035 m/s) in all regimes. Additional stationary Doppler-only offset mimics 0.25 m/s and deliberately constructed coherent range+Doppler offset mimics 0.1 m/s range change; neither is a measured hardware error distribution. Clutter control introduces a stationary reflector after frame 11. Single fixed-height xy candidate (0.7 m grid), three training receivers select location and Doppler hypothesis, two disjoint receivers provide range histories; no truth count, true position or offsets used at inference. Ground truth only used in generation and evaluation.

For each held receiver/frame, maximize nonnegative-amplitude template-fit improvement on the integrated range profile (0.035 m sub-bin template grid, +/-1.4 m around current training candidate range, signal score >=12). Template grid spacing is NOT measurement resolution. Regress fitted centers on past sample time with intercept, independent per receiver. Standard error from residual variance with 0.12 m noise floor. Compare observed slopes with zero and with slopes of exact ranges along backward constant-current-velocity trajectory ending at current candidate. Both models independently profile out bounded per-receiver slope bias, either 0 or +/-0.05 m/s. Cost is sum squared excess beyond bound divided by squared standard error. Confirm if null-minus-moving cost >=9, moving cost <=9, AND training Doppler gate passes. Not calibrated chi-square tests: temporal dependence, selection, common errors and fitted nuisances invalidate naive significance interpretation. Both held receivers must have current qualified center and >=75% of window samples. Reset history after a missing candidate or >1.15 m jump. No future samples; no emitted refined position. Time synchronization is perfect by construction; geometry and clutter simplified. No SDR.

## Results (common eligible frames within each window)

Positive moving matches at 0.75 m xy tolerance; false motion counts include unmatched positives. All three methods compared on the identical eligible subset. A crossing frame may have two true targets but at most one candidate.

| Regime / window | Eligible frames | Doppler | Zero drift | Bounded drift |
|---|---:|---:|---:|---:|
| 0.10 m/s / 2.75 s | 82 | 55 | 2 | 0 |
| 0.25 m/s / 2.75 s | 71 | 60 | 39 | 33 |
| 0.5 m/s / 2.75 s | 37 | 37 | 29 | 33 |
| 0.10 m/s / 5.75 s | 43 | 28 | 8 | 6 |
| 0.25 m/s / 5.75 s | 38 | 33 | 16 | 28 |
| 0.5 m/s / 5.75 s | 15 | 15 | 5 | 11 |
| Doppler offset false / 5.75 s | 31 | 31 | 0 | 0 |
| Range+Doppler drift false / 5.75 s | 40 | 32 | 26 | 14 |

Eligibility collapses from 936/1920 frames at 0.75 s to 555 at 2.75 s and 246 at 5.75 s; warmup, weak or absent returns and history reset all contribute. Do not compare conditional results between windows as a paired estimate of a duration effect. At 5.75 s eligible motion TP/FP/FN: Doppler 90/71/28; zero drift 33/28/85; bounded drift 50/16/68. Bounded drift has better conditional tradeoff at this window because it also relaxes moving-model mismatch. It still gives 14 false positive outputs in coherent-drift stress scenes (one matched stationary target, 13 unmatched). At 2.75 s crossing has only 1 bounded-confirmed moving instance out of 66 eligible moving instances, dropout 6/19. No weak-target or empty windows eligible at any duration. The occupancy detector is unchanged: full-bank TP/FP/FN 1269/302/491; 112 clutter false occupancy outputs; only 13/160 weak targets matched. These are not human detections. No identity evaluation or performance claim. The ideal .1 m/s control has zero-drift score difference 27.62 but bounded 2.75 (below 9), so even perfect center measurements at this geometry and assumed noise floor do not guarantee confirmation.

**Decision:** keep this as a diagnostic only, never filter occupancy by it. Longer windows and nuisance drift improve some conditional motion estimates but lower availability and still fail under coherent calibration drift. No inference-time access to known velocity or true count. Next prioritize independently measured stationary-reference range and Doppler drift constraints, then per-track observation-association history with explicit ambiguity and abstention rather than extending a single-candidate model. In physical validation: record repeated empty-room and surveyed stationary reflector returns over minutes, estimate per-receiver range/Doppler drift and cross-receiver covariance, then run controlled 0.1/0.25/0.5 m/s trajectories and independent crossing/dropout sequences, report unconditional recall, availability, error and latency; lock thresholds on a calibration session and test on another. No calibrated physical observations, live throughput, SDR geometry or actual protocol verification. Only temporal-fusion paths changed.
