# Receiver uncertainty weighting — 2026-12-10, iteration 4

**Negative result: retain unweighted greedy pursuit-10.** A fixed calibration-derived receiver weight did not improve F1, even when the calibration noise pattern persisted, and degraded F1 more when noise moved to other receivers. Do not silently deploy this weighting in the fusion pipeline.

## Reproduce

```sh
node research/radar-inversion/noise-weighted-pursuit.mjs > /tmp/wavesense-noise-weighted.json
```

[Code](noise-weighted-pursuit.mjs), [full frame-level results](noise-weighted-pursuit-results.json). Derived from joint-refit.mjs blob 02ba0781b3074adc427a53bf14b1049acbe3f144. Executed the source in a JS runtime with the final console output replaced by a return statement, not via a Node process or a timing benchmark. Two explicit algebra/weight tests passed, plus residual energy, independent residual reconstruction, nonnegative coefficient, valid-weight and target-count invariants throughout the experiment. An initial unit-test expectation incorrectly treated a variance above the cap threshold as capped; corrected the fixture, not the estimator, and reran the complete suite.

## Design

Fresh seeds 108721+151*regime_index+37*replicate; two layouts per six prior regimes (empty, empty_drift, mixed, stationary, drift, dropout), three frames each, evaluated under three conditions: 108 frame observations, 216 target instances, 108 stationary. Twelve unique randomized layouts, repeated across conditions (not 36 independent layouts). Same sensor positions, prior perturbation model and background-first protocol as iteration 3. Within a condition all methods use the same observed arrays. No target count or true positions enter inference.

- Nominal: original homogeneous additive noise (.045 pre-clipping SD in arbitrary synthetic power units).
- Stable noise: prior perturbed geometry and kernel model; per-receiver noise SD multipliers [1,1,1,3,4], rotated by seed modulo 5. Calibration and target frames share multipliers.
- Noise shift: same perturbed geometry and calibration as stable noise, but rotate the noise multipliers by two receiver indices after calibration. Noise is clipped at zero in the simulator, so this also changes the mean noise floor. These are illustrative stress conditions, not estimates of actual device noise or models of coherent interference.

Twelve independent synthetic empty observations before entry estimate per-bin sample variance and mean. Pool the variances across 320 bins per receiver to estimate s_i^2; use w_i=min(1, .05/sqrt(s_i^2*(1+1/12))). This is a conservative capped whitening factor (not a probability); multiply both signed residual and each dictionary coefficient of that receiver by w_i. Fit coefficient = dot(a',r')/dot(a',a'), accept >=.15 and rank by squared reduction; preserve the previous shortlist (unweighted background backprojection), stop=10 relative to .05 nominal scale, 1.3 m NMS and heuristic height centroid. Unweighted comparator sets all w_i=1. The fixed stop threshold is inherited, not recalibrated separately for each method; this is a policy comparison, not an optimal comparison at matched recall/false-alarm rate. Inference uses only the 12 calibration observations, not the simulated noise factors.

Reference: NIST/SEMATECH e-Handbook of Statistical Methods, [Accounting for Non-Constant Variation Across the Data](https://www.itl.nist.gov/div898/handbook/pmd/section4/pmd452.htm) and [Weighted Least Squares Regression](https://itl.nist.gov/div898/handbook/pmd/section1/pmd143.htm), checked 2026-12-10. The handbook explains inverse variance weighting and the risks of estimating weights from limited replication. Our capped, pooled heuristic is not an exact covariance model or reproduction of an experiment in the handbook. The module vendor [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) still documents 20 x 16 squared-amplitude words; actual firmware scaling and bin velocity remain unmeasured.

## Results (1.25 m 3D matching)

| Condition | Raw F1 | Column F1 | Background column F1 | Greedy TP/FP/FN (F1) | Weighted TP/FP/FN (F1) |
|---|---:|---:|---:|---:|---:|
| Nominal | 18.9% | 26.1% | 53.1% | 70/19/2 (87.0%) | 70/19/2 (87.0%) |
| Stable noise | 13.3% | 31.3% | 50.2% | 67/36/5 (76.6%) | 62/33/10 (74.3%) |
| Noise shift | 8.9% | 28.3% | 52.6% | 70/40/2 (76.9%) | 62/45/10 (69.3%) |

At .75 m tolerance, greedy vs weighted F1: 79.5% vs 79.5%, 65.1% vs 62.3%, and 65.9% vs 57.0%, respectively. In the shifted condition weighted misses rose from 2 to 10 at 1.25 m; false positives rose from 40 to 45. Stable weighting reduces three false positives but loses five matches. All three conditions produce six changed-empty false detections in six frames for both pursuit variants. Stationary matches at 1.25 m are 35/36 for both nominal and stable, and 35/36 vs 34/36 for shifted noise.

## Limitations and decision

The synthetic model remains additive power with clipped Gaussian noise, simple ghost surrogate and nominal inversion geometry. Receiver-level pooling misses local interference and correlations; unweighted candidate screening may already discard useful hypotheses, and weighted stopping may reject weak but real targets. Calibration weights are fixed, no online noise monitoring. Not a general rejection of inverse-covariance estimation. No measured hardware accuracy, acquisition, SDR fusion, latency or real-time performance. Fit energies in the two different objectives cannot be compared directly. Small layout sample; no population confidence intervals.

Next: test a prespecified per-sensor consistency diagnostic using held-out receiver residuals, keeping unweighted inference as the reference; separate sensor-health gating from person detection and compare matched false-alarm/recall curves on fresh scenes. No automatic sensor exclusion or production changes based on this study. No changes to main or other tracks.
