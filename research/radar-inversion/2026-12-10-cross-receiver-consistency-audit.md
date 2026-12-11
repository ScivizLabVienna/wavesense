# Cross-receiver predictive consistency — 2026-12-10, iteration 5

Synthetic only. Three-receiver output gating reduced false peaks in all three noise regimes, but worsened recall, especially during dropout. Preserve unweighted pursuit as the high-recall baseline; expose consistency as a diagnostic or selectable precision-oriented mode, not a calibrated probability or mandatory sensor-health gate.

## Reproduction and sources

```sh
node research/radar-inversion/cross-receiver-consistency.mjs > /tmp/wavesense-consistency.json
```

[Code](cross-receiver-consistency.mjs), [full metrics and per-frame predictive scores](cross-receiver-consistency-results.json). Derived from noise-weighted-pursuit.mjs blob e8113968ac1056279602b67d4b3279fe8b38d9c5. Executed the same JS source with final console output replaced by a return statement in a JS runtime; Node CLI not independently run. Six explicit algebra tests (four new plus two inherited weight tests) and all energy, count, residual reconstruction and support invariants passed. No runtime benchmark.

Primary references checked 2026-12-10: [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) documents 20 Doppler by 16 range gates, four bytes per squared-amplitude value; actual device protocol, scale and velocity mapping remain unmeasured. [Huang et al., DART, CVPR 2024](https://openaccess.thecvf.com/content/CVPR2024/html/Huang_DART_Implicit_Doppler_Tomography_for_Radar_Novel_View_Synthesis_CVPR_2024_paper.html) uses physics-based prediction of range-Doppler measurements from learned scene reflectance/transmittance but requires known moving radar poses/velocities and static scenes. See also [authors' implementation](https://wiselabcmu.github.io/dart/). Our fixed-sensor sparse residual test is not a DART reproduction and makes no claim to its metrics or capabilities.

## Method and design

New layout seeds 147131+163*regime_index+41*replicate; two layouts in each of empty, empty_drift, mixed, stationary, drift and dropout. Three frames per layout, repeated in nominal, stable unequal noise and shifted noise conditions from iteration 4: 108 frame observations, 216 target instances, 108 stationary, 12 unique randomized scene layouts (not 36 independent rooms). Calibration uses 12 independent synthetic empty observations before entry. Same forward-model mismatch, layout, clipping, furniture and multipath surrogate as prior experiment; no oracle inputs to inference. Raw, height-column, background column and unweighted pursuit-10 baselines unchanged.

For each selected atom, before subtracting its global fit, accumulate per-receiver c_i = dot(a_i,r_i) and n_i = dot(a_i,a_i). Fit nonnegative amplitude alpha_-i = max(0, sum_{j!=i} c_j / sum_{j!=i} n_j). If either side has zero dictionary energy, mark unavailable, not zero. Evaluate predicted reduction on receiver i as (2 alpha_-i c_i - alpha_-i^2 n_i)/.05^2. Count receivers with reduction >= 4; compare output-only gates of >=3 and >=4. The .05 scale and threshold 4 are illustrative heuristic constants, not noise-calibrated significance levels. All selected atoms still update the original residual, including subsequently hidden atoms; no refit or feedback. The shortlist, candidate selection, and earlier residual updates use every sensor, so this is leave-one-receiver-out amplitude prediction conditional on a jointly selected location, NOT independent validation. Common amplitudes assume approximately consistent gain/scattering across receivers.

## Results (1.25 m 3D matching)

| Condition | Raw F1 | Column F1 | BG column F1 | Greedy TP/FP/FN (F1) | Gate 3 TP/FP/FN (F1) | Gate 4 TP/FP/FN (F1) |
|---|---:|---:|---:|---:|---:|---:|
| Nominal | 13.6% | 28.6% | 52.5% | 68/9/4 (91.3%) | 65/2/7 (93.5%) | 50/1/22 (81.3%) |
| Stable unequal noise | 12.2% | 25.0% | 46.2% | 68/27/4 (81.4%) | 61/14/11 (83.0%) | 51/2/21 (81.6%) |
| Shifted noise | 10.6% | 23.4% | 45.5% | 63/28/9 (77.3%) | 53/11/19 (77.9%) | 44/1/28 (75.2%) |

Across conditions greedy vs gate 3: 199/64/17 vs 179/27/37 (TP/FP/FN). False detections down 57.8%, recall down 92.1% to 82.9%, micro F1 83.1% to 84.8%. At .75 m tolerance, F1 by condition: 81.9/64.7/60.1% vs 84.9/70.7/63.2%. Stationary matches at 1.25 m: 36/33/33 vs 36/33/30 out of 36 per condition. In single-node dropout specifically, baseline matched 18/18 in each condition; gate 3 matched 17/15/11, gate 4 matched 10/9/7. In changed-empty scenes false peaks decreased 4/5/5 to 2/3/2 (gate 3); coherent moved-furniture returns are not necessarily distinguishable from people. All normal empty scenes emitted zero for pursuit variants. No tuned threshold selection or confidence interval claim; small repeated sample.

## Decision and next falsification

Keep evidence support counts and predictive residuals alongside unfiltered candidates for temporal fusion, with explicit unavailable status; do not identify failing sensors from candidate residual alone. Future experiment: genuinely exclude a receiver during shortlist generation and all residual updates, then evaluate its untouched tensor; compare support normalized by available coverage, matched-precision recall curves, and independent physical empty-room calibration. Test view-dependent scattering and narrow FOV before using any consistency gate. No measured hardware, real-time throughput, SDR geometry or real room/person validation. No main or other track edits.
