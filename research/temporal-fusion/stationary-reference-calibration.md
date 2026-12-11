# Iteration 17 — stationary reference correction (2026-12-11)

## Reproduction and scope

Read current main README (blob 6e972a7407e46c03f75ed2b38453d55dfeeba2ec), HANDOVER, research/acquisition-calibration/experiment-log docs, temporal diagnostic and room model, previous branch README and iteration 16 sub-bin range-slope source/report/results. No tracker or main changes. New standalone per-receiver experiment, not integrated multi-target tracking.

```sh
node research/temporal-fusion/stationary-reference-calibration.mjs > /tmp/stationary-reference-calibration-results.json
diff -u research/temporal-fusion/stationary-reference-calibration-results.json /tmp/stationary-reference-calibration-results.json
```

Source blob dcc7be3af8a604e522e5061bdc011fcddad2b9dd; results blob bd84f47463cdb8b57c41505765d0496ab1987a0f. Two direct V8 runs produced identical numerical results; third execution from fetched committed source (only console output replaced by a return) also matched. 57751 assertions per run. Independent Node CLI not run. 96 scenes (12 regimes × 8 seeds), 40 frames, 5 independent simulated receivers, 19200 generated tensors, 96 masked; exact seeds and constants in JSON. No actual RF data or measured throughput.

Primary sources checked December 11, 2026: [Waveshare HMMD Debug Mode](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) specifies Doppler-major 20 × 16 × four-byte squared amplitude values, 1288 bytes including framing. Simulation internally range-major; physical firmware shape, Doppler bin/sign, drift and clutter suppression still unverified. [Ellis et al., Use of the Earth's Surface as a Reference to Correct Airborne Nadir-Looking Radar Radial Velocity Measurements for Platform Motion](https://doi.org/10.1175/JTECH-D-19-0019.1), JTECH 36(7), 2019, publisher article describes subtracting the stationary surface's measured radial velocity. This is a different sensor and correction problem; only the zero-reference principle transfers. [Guo et al., DGRO](https://doi.org/10.3390/s24206559), Sensors 24(20), 6559, 2024, full article uses stationary-point Doppler and robust estimation for moving angle-resolved radar. Neither paper validates this hardware or algorithm.

## Design

Synthetic signed residual power with additive iid Gaussian noise SD .025, separable Gaussian peak widths .58 range bins and .78 Doppler bins. Nominal 16×20, .7 m range, hypothetical .2 m/s Doppler, .25 s step. Each receiver has two assumed surveyed stationary reference ranges centered on bins 2 and 5, and a predeclared isolated test target search gate 7–14. Reference ranges are configuration, not hidden truth of target. Test target radial speeds are independent scalar fixtures with direction-dependent magnitudes, not a geometrically consistent multi-receiver 3D trajectory; truth used solely in generator/scorer. No angle estimation, no target association. Fit peak center by three-point log-parabolic interpolation on each axis; reject nonpositive neighbors, low curvature, peak < .19 or edge maximum. No claim that sub-bin interpolation implies sub-bin physical resolution. Reference residual estimates relative to surveyed range and zero velocity correct target peak. Four policies: uncorrected; single first anchor; dual fresh if both agree within .14 m and .045 m/s; dual held, up to 4 frames (1 s), invalidated by inconsistent surviving reference or mutual disagreement. No future samples; no actual drift parameters provided to inference. Motion threshold .075 m/s in absolute radial velocity, so low-projection moving targets are scored as subthreshold (not necessarily stationary). Recall counts unavailable samples as misses. RMSE conditional on available estimates; compare availability explicitly. Noise, widths, reference strength and drift all assumed. Tests include exact ideal Gaussian center, age, disagreement, equal contamination ambiguity and metric accounting.

## Results

Each regime 1600 receiver-frame opportunities. Counts are individual radial measurements, not people or fused detections.

| Regime / metric | Uncorrected | Single | Dual fresh | Dual held |
|---|---:|---:|---:|---:|
| Systematic offset, stationary false motion | 1045 | 0 | 0 | 0 |
| Same, available | 1570 | 1564 | 1562 | 1568 |
| 0.1 m/s scenario, radial positives recovered /760 | 537 | 670 | 681 | 681 |
| Drift + slow motion, radial positives recovered /720 | 704 | 647 | 650 | 656 |
| Drift + slow motion, subthreshold positives /880 | 542 | 53 | 48 | 48 |
| One reference contaminated, stationary false motion | 6 | 228 | 0 | 0 |
| Both references contaminated, stationary false motion | 48 | 229 | 229 | 229 |
| One reference missing, radial positives recovered /760 | 468 | 572 | 586 | 651 |
| Bias step while both missing, stationary false motion | 1092 | 0 | 0 | 158 |
| Weak second reference, available | 1573 | 1572 | 0 | 0 |

Offset-still conditional radial velocity RMSE .11274/.00840/.00771/.00772 m/s; range RMSE .13008/.03094/.02760/.02763 m. These optimistic estimates reflect ideal isolated peaks and a matched bias model; not hardware resolution. Both-reference contamination deliberately replaces both anchor returns with the same +.20 m/s motion offset, so agreement cannot identify it. One-anchor contamination same shift on only the first. Missing-reference outage frames 18–23; in stepMissing a +.19 m/s bias jump starts at frame 18 while both refs absent and persists. Fresh policy abstains, held can output stale false motion. Weak reference amplitude deliberately under gate; no dual output. Empty target gate has zero false presence in this simplistic noise-only control. No human classification, recall/precision of tracks, identity, live calibration, geometry reconstruction or SDR fusion claims.

## Decision and next falsification

Prefer fresh dual agreement as **optional quality gate for a motion-calibration channel**, not occupancy filter. Do not silently use held calibration as fresh; retain timestamp, agreement, uncertainty and unavailable status, and never convert lack of motion evidence into stationary-person certainty. Single reference may be useful for diagnostics but cannot reject contamination. Shared contamination remains fundamentally ambiguous without independent evidence. Need physical experiment with surveyed reflectors at separated range gates, repeated empty-room calibration, varying temperature/time and mutual radar interference, known-motion distractor crossing each reference gate, reference removal, controlled receiver clock or configuration changes, and independent stationary/moving test target. Verify that debug firmware retains static reference peaks at all, and whether range-dependent or nonlinear calibration invalidates shared offset assumption. Lock thresholds on calibration session, evaluate held-out sessions with unconditional availability and precision/recall. Next integrate per-track histories only after testing reference overlap with target and asynchronous timing. Keep raw recordings private. No SDR transmission or changes outside research/temporal-fusion.
