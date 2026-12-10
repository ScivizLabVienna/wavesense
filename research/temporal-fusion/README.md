# Temporal fusion — causal tracking baseline (2026-12-10)

## Reproduce

From repository root on this branch:
```sh
node research/temporal-fusion/kalman-association.mjs > /tmp/kalman-association-results.json
```

[Committed results](kalman-association-results.json) were computed by executing the complete experiment in a JavaScript runtime. Five assertions passed (global assignment, tentative confirmation, prediction/covariance, expiry, out-of-order rejection). No external dependencies or downloaded training data. The forward model is adapted from main's temporal diagnostic (source blob SHA recorded in code); fixed seeds, settings, per-scene results and aggregated counts are included.

## Method

The first classical tracker consumes the same column detections as the untracked baseline. It maintains independent constant-velocity x/y Kalman states, two-hit confirmation, three-update coasting limit and 0.8 s expiry. A bounded exact assignment solver minimizes gated squared innovation cost with a miss penalty. Height remains a heuristic centroid/spread, not a resolved 3D Kalman state. The tracker sees current and prior detections/timestamps only; it receives no ground truth or known person count. Assignment uses no appearance embeddings. Covariance and confirmation are heuristic, not calibrated posterior probabilities. The illustrative nominal settings are position measurement sigma 0.55 m, acceleration sigma 1.2 m/s² per step and 1.5 m Euclidean gate. No claimed optimality. No Mamba or learned residual yet.

Method reference: Bewley et al., [Simple Online and Realtime Tracking](https://arxiv.org/abs/1602.00763), 2016, DOI 10.1109/ICIP.2016.7533003. The paper concerns video bounding-box tracking; this implementation only draws on its classical predict/associate/update pattern. It is not the original SORT code or its benchmark, and uses an exact small assignment DP instead of Hungarian assignment. The source paper's reported runtime and accuracy do not transfer to radar.

## Evaluation

Twelve new seeded scenes with randomized furniture/trajectory parameters, 22 frames each, 264 frames and 792 target instances. Three scenes each for crossing, movement-to-stop, dropout, and separated trajectories. Variable synthetic intervals 0.15–0.25 s; dropout scenes lose one radar at a time and all five for three consecutive frames. Same forward model family as main; new scene seeds do not constitute independent physical validation. All methods use identical simulated frames. Settings frozen before executing this bank; use fresh scenes for further selection/testing. Matching is one-to-one, maximizing matches and then minimizing 3D position distance, independently at 0.75 m and 1.25 m tolerance.

| Method | Tolerance | TP | FP | Recall | Precision | F1 |
|---|---:|---:|---:|---:|---:|---:|
| Raw maxima | 0.75 m | 417 | 1623 | 52.7% | 20.4% | 29.4% |
| Column | 0.75 m | 450 | 391 | 56.8% | 53.5% | 55.1% |
| Tracker | 0.75 m | 489 | 394 | 61.7% | 55.4% | 58.4% |
| Raw maxima | 1.25 m | 632 | 1408 | 79.8% | 31.0% | 44.6% |
| Column | 1.25 m | 509 | 332 | 64.3% | 60.5% | 62.3% |
| Tracker | 1.25 m | 559 | 324 | 70.6% | 63.3% | 66.7% |

At 1.25 m the tracker matches 16 of 27 target instances during complete sensor loss (59.3%), compared with zero for instantaneous baselines. These are **predictions**, not observations. It matches 7 of 41 stationary target instances (17.1%); the detector's zero-Doppler suppression remains the dominant limitation. At 0.75 m tracking emits three more false detections than column-only, despite improving recall and precision, so this is not a robust ghost-elimination result. Conditional matched 3D mean error increases from 0.523 to 0.535 m at 1.25 m. At that tolerance, 18 changes of track ID occur between consecutive matched observations of a given true target (including gaps); not official MOT IDSW or IDF1. Conditional matched xy 95% ellipse coverage is 99.6%, not evidence of calibration: selection bias and conservative covariance are likely. No claim that height uncertainty is Gaussian or that a position tolerance measures spatial resolution.

## Hardware and next steps

The parallel [radar protocol audit](https://github.com/ScivizLabVienna/wavesense/blob/research/radar-inversion/research/radar-inversion/README.md) records vendor documentation for 16 range × 20 Doppler power words, 0.7 m gates and default ±45° detection envelope. The direct vendor URL was inaccessible during this run; protocol details are attributed to that audit, not independently reverified here. This simulation adopts a ±45° azimuth hard cutoff for sensitivity, which is not a calibrated beam model, and retains the hypothetical 0.2 m/s Doppler spacing. At default UART rate a documented frame would take about 112 ms; variable simulation update times do not establish actual throughput or timing. Sensor positions fixed, three targets per scene, no empty-room scenes or coherent multipath. No actual asynchronous per-node observations or SDR fusion yet; timestamp jitter is only on complete reconstructed frames. No real data.

Next: pair the radar branch's independently collected synthetic empty-room subtraction with this tracker on fresh scenes, explicitly compare background-only, tracker-only and joint effects. Add empty and changed-clutter scenes, variable target counts and entry/exit. Evaluate identity continuity and prediction-only false alarms, velocity error and calibrated uncertainty; introduce timestamp uncertainty and delayed per-node observations only after that comparison. Do not select neural residuals before a strong classical baseline.
