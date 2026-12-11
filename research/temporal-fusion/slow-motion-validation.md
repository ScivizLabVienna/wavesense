# Iteration 14 — receiver-disjoint slow-motion evidence (2026-12-11)

Reviewed main README, research/acquisition/experiment-log docs and temporal-diagnostic, plus track README and iteration 13 source, results and documentation. Prior progress: 7fd461fe1bfacda2094f275f11cfe8c9361d5e61. This increment is a separate single-candidate diagnostic rather than a replacement detector or multi-target tracker.

## Reproduce

From repository root:
```sh
node research/temporal-fusion/slow-motion-validation.mjs > /tmp/slow-motion-validation-results.json
diff -u research/temporal-fusion/slow-motion-validation-results.json /tmp/slow-motion-validation-results.json
```
Two executions of the complete experiment function in V8 matched exactly, 5783 assertions each. exact committed-source replay matched JSON byte-for-byte. Independent Node CLI execution not performed. Source blob ad71a7d64f21999690b5d284ee1471d7b98b6dca; results blob 93c5c347ec1f13eb2b06bbedaba94c5f9f1c204f.

Primary source: Guo et al., [DGRO: Doppler Velocity and Gyroscope-Aided Radar Odometry](https://doi.org/10.3390/s24206559), Sensors, published 2024-10-11, publisher full text checked 2026-12-11. Section 3.1 uses projected radial velocities and least squares/RANSAC with measured angle-resolved 76–81 GHz point clouds; we only use the radial projection identity, not their algorithm, hardware or reported performance. [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) rechecked: 20 Doppler × 16 range × four-byte squared amplitude, Doppler-major wire order and nominal 70 cm gate. Related module, not proof of our installed firmware or signed velocity bins. Synthetic array range-major, assumed 0.2 m/s spacing.

## Method

72 seeded scenes (12 regimes × 2 layouts × 3 replicates), 576 frames, 2880 generated tensors, 12 masked held receiver tensors. Fresh noise/trajectory seeds, same two layout geometries as previous iteration; not independent physical layouts. One fixed-height (1.1 m) xy candidate per frame found on a 0.7 m grid using three receivers and range-integrated power. Range matched projection yields one Doppler profile per receiver at selected position. Compare nonnegative amplitude-profiled stationary and moving Gaussian templates; 16 directions, coarse speed 1 m/s versus fine 0.1/0.25/0.5/1 m/s plus zero. Training requires two receiver gains >=9 noise-normalized SSE units and total gain >=18. Freeze candidate and velocity; validate on two disjoint receivers, both must be visible, available and each exceed 9. Missing receiver => abstention, never negative motion evidence. Persistent variant requires current positive held evidence and another in last three indices; resets on missing candidate or position jump >1.15 m. Thresholds illustrative, not statistically calibrated. Held amplitudes fitted locally, not predicted absolute powers; selection of position/velocity is independent of held receiver data, as tested by altering held observations.

Simulation uses signed background-subtracted Gaussian noise and single point responses with slightly mismatched template widths; no physical multipath, extent, changing clutter, or timing jitter. Fixed height is a simulator restriction, not estimated 3D geometry. Moving-object control counts as motion (not person). Crossing has two scatterers but only one possible output, so aggregate recall has a structural ceiling. This is not a full track/identity benchmark; no oracle inputs to inference. Coherent-offset condition deliberately constructs stationary per-node velocity-zero offsets equal to the radial projection of 0.25 m/s motion at that fixed position. Independent offset stress uses 0.18 m/s standard deviation, constant per scene; neither is measured hardware behavior.

## Results (motion labels at 0.75 m xy tolerance)

| Policy | TP/FP/FN | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| coarse_train | 187/20/215 | 90.34% | 46.52% | 61.41% |
| fine_train | 259/97/143 | 72.75% | 64.43% | 68.34% |
| fine_disjoint | 176/48/226 | 78.57% | 43.78% | 56.23% |
| fine_persistent | 132/39/270 | 77.19% | 32.84% | 46.07% |

| Regime | Coarse train | Fine train | Fine disjoint | Fine persistent |
|---|---:|---:|---:|---:|
| 0.10 m/s detected /48 | 0 | 42 | 1 | 0 |
| 0.25 m/s detected /48 | 0 | 31 | 29 | 24 |
| Independent offset false /48 | 6 | 34 | 5 | 4 |
| Coherent offset false /48 | 0 | 48 | 41 | 35 |
| Calibrated stationary false /48 | 0 | 0 | 0 | 0 |

Fine grid recovers low-speed motion but increases calibration-sensitive false positives; held validation rejects most independent-offset false positives but also nearly all 0.10 m/s detections. All 12 masked hold frames abstain. Weak target localization fails before motion inference (2/48 matches), and crossing has at most one candidate. Exact synthetic tensor equality is asserted between a moving point and a stationary point with matching projected Doppler offsets at one fixed location; this is instantaneous nonidentifiability, not entire moving trajectory equivalence. Persistent confirmation cannot repair systematic offsets. No semantic classification or identity improvement demonstrated.

**Decision:** keep scattering occupancy unfiltered; motion provenance remains experimental. Do not select fine grid for deployment before signed Doppler-zero calibration and repeatability across nodes, levels, temperatures and time. Next test independent position-displacement consistency against Doppler using longer causal windows and calibration-bounded null hypotheses, including stationary low-amplitude clutter and moving objects. In physical validation use surveyed static reflector and controlled slow motion, consented recordings, held-out sessions, independently calibrated zero offsets, and report abstentions separately. No live throughput or physical accuracy asserted, no SDR or raw recordings.
