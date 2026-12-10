# Joint nonnegative amplitude refitting — 2026-12-10, iteration 3

**Decision: retain greedy pursuit-10 as the current detection baseline.** Joint amplitude refitting reduced the fitted residual but worsened precision at fixed detection thresholds, especially under the perturbed sensor model. This is a useful negative result; smaller residual is not equivalent to more reliable geometry or person detection.

## Reproduce

```sh
node research/radar-inversion/joint-refit.mjs > /tmp/wavesense-joint-refit.json
```

Source: previous `sparse-mismatch.mjs` blob 9961929b7fc8545a0db57813bc4aa6a0b0f71475, derived from main's `experiments/room10m.mjs`. Tested the exact JS source in the available JS runtime, not a physical sensor or a Node timing benchmark. [Code](joint-refit.mjs), [all frame metrics](joint-refit-results.json). Seed formula 95173+137*regime_index+31*replicate; two layouts per each of the six fixed regimes, three frames each, nominal and perturbed conditions. 72 frame observations, 144 target instances (72 stationary); same observations for all methods within a condition. New seeds relative to iteration 2, same simulator family and same sensor placement. The stop=10, .15 amplitude floor, 1.3 m xy suppression and 1200 candidate shortlist are fixed from iteration 2. No target count or positions supplied to inference. Nominal/perturbed generator preserves prior illustrative pose, gain, beam and kernel errors; different visibility can change subsequent random draws, so the two conditions are not identical noise realizations.

## Intervention

After each greedy atom selection, solve approximately the nonnegative least-squares problem on the selected set with up to 24 cyclic amplitude updates per atom. For residual r=y-Ax, update x_j to max(0, x_j + (a_j^T r)/(a_j^T a_j)), then update r by subtracting the coefficient change times a_j. This is elementary coordinate minimization; reference: Stephen J. Wright, *Coordinate Descent Algorithms*, 2015, [author preprint](https://arxiv.org/abs/1502.04759), DOI [10.1007/s10107-015-0892-3](https://doi.org/10.1007/s10107-015-0892-3), verified 2026-12-10. No claim of reproducing the paper's experiments. The location and velocity atoms remain fixed once chosen; NMS continues to exclude nearby locations even if a coefficient shrinks. Weak final coefficients below .15 are not emitted, but remain in the fit diagnostics. The original height centroid heuristic remains; no probability calibration.

Tests: known overlapping two-atom solution and nonnegative boundary solution both passed; residual update identity, monotonic fit energy, independent residual reconstruction, nonnegative amplitudes, row/target counts verified throughout suite. Max absolute selected-set KKT residual was 9.30e-9 nominal and 3.35e-8 perturbed; not a certificate of global dictionary optimality.

## Detection metrics (3D matching radius 1.25 m)

| Sensor model | Method | TP/FP/FN | F1 | Precision | Recall |
|---|---|---:|---:|---:|---:|
| Nominal | raw | 33/254/39 | 18.4% | 11.5% | 45.8% |
| Nominal | column_notch | 9/16/63 | 18.6% | 36.0% | 12.5% |
| Nominal | background_no_notch | 53/62/19 | 56.7% | 46.1% | 73.6% |
| Nominal | pursuit_10 | 70/21/2 | 85.9% | 76.9% | 97.2% |
| Nominal | joint_refit_10 | 71/23/1 | 85.5% | 75.5% | 98.6% |
| Perturbed | raw | 26/262/46 | 14.4% | 9.0% | 36.1% |
| Perturbed | column_notch | 30/96/42 | 30.3% | 23.8% | 41.7% |
| Perturbed | background_no_notch | 63/92/9 | 55.5% | 40.6% | 87.5% |
| Perturbed | pursuit_10 | 70/36/2 | 78.7% | 66.0% | 97.2% |
| Perturbed | joint_refit_10 | 70/42/2 | 76.1% | 62.5% | 97.2% |

At .75 m tolerance greedy vs refit F1 is 82.2% vs 81.9% nominal, and 73.0% vs 70.7% perturbed. Under perturbation the tighter matches are unchanged (65/72); false positives rise from 41 to 47. At 1.25 m both match 70/72 perturbed targets and all 36 stationary targets. Both generate three false positives in six changed-empty frames per condition; moving furniture remains indistinguishable from a stationary return using this model.

Aggregate squared residual decreases from 181.549 to 177.126 nominal (-2.44%), and 205.570 to 195.792 perturbed (-4.76%). These aggregate fits include all selected coefficients and can differ in selected support. Joint refit emits 94 vs 91 nominal and 112 vs 106 perturbed. All selected coefficients passed the final amplitude floor in these trials; additional atoms account for the increased false detections. No latency or compute throughput measured.

### Conditional uncertainty diagnostic

Exact paired stratified layout bootstrap over these synthetic observations, resampling two layouts with replacement within each of six regimes, preserving all three frames and both methods for each chosen layout. Enumerate AA, AB, BB with probabilities .25, .50, .25 per regime (729 combinations), sum TP/FP/FN, compute F1(refit) minus F1(greedy), and take weighted 2.5/97.5 percentiles. No random seed is needed. The intervals describe sensitivity to the small synthetic layout sample, not population confidence or hardware uncertainty; two layouts per regime are far too few for strong statistical claims.

| Model | Radius (m) | Delta F1, percentile range (percentage points) |
|---|---:|---:|
| Nominal | 0.75 | -2.76 to 2.48 |
| Nominal | 1.25 | -2.98 to 2.48 |
| Perturbed | 0.75 | -3.18 to -1.59 |
| Perturbed | 1.25 | -3.42 to -1.71 |

To reproduce the intervals from the JSON, group rows by mismatch, radius, regime, seed and method, sum TP/FP/FN over frames, form the six pairs of layout count vectors (greedy TP/FP/FN then joint TP/FP/FN), and enumerate the weighted combinations above. F1 = 2TP/(2TP+FP+FN). Quantile is the first sorted difference with cumulative weight at least the requested percentile.

## Limitations and next test

- Additive power and simplistic ghost scattering remain favorable. No measured beam, Doppler mapping, clutter, cross-device timing, or SDR evidence.
- The result is not a general rejection of NNLS. Fixed thresholds were inherited from greedy pursuit, so refitting may need separately calibrated complexity/false-alarm control. Do not tune on these layouts and call them independent.
- For a practical improvement, prioritize uncertainty-weighted residuals using repeated empty-room calibration, plus per-sensor consistency / held-out sensor prediction and explicit unknown scene-change labels. A persistent stationary return cannot be called a human solely from this power model.
- Preserve the original greedy baseline and this negative regression test; evaluate any new policy on fresh layouts with gain drift, interference and coherent cancellation surrogates. No main changes or cross-track writes.
