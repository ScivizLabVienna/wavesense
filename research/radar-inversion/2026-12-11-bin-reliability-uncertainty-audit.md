# Scene-cluster uncertainty of reliability weighting — 2026-12-11

## Decision
Retain unweighted consistency-filtered inversion as reference. Soft receiver weighting has a modest positive coarse-tolerance association in this existing synthetic suite, but no demonstrated fine-localization advantage. Per-bin weighting is not demonstrably better than soft weighting. Do not select thresholds on this reused evaluation set.

## Reproduce
`node research/radar-inversion/bin-reliability-uncertainty.mjs > /tmp/bin-reliability-uncertainty.json`

Input is the prior [bin reliability results](bin-reliability-results.json) pinned to Git blob 07e39518fb4ef4e8486ce3ceec16b3eef344f95c. Output: [uncertainty results](bin-reliability-uncertainty-results.json). Code executed twice before commit and once after re-fetching committed source and results in a JS runtime; JSON objects identical. 2186 explicit assertions per execution including unique row keys, paired scene completeness, published F1 agreement and resampling strata. Node CLI wrapper and cryptographic hash check not independently executed.

## Method
Reanalysis only, not a new simulation. 480 rows are method/threshold summaries of 48 paired clean/fault frames from 12 independently seeded synthetic scene sessions; there are three placement families, four regimes per layout and two frames per condition/session. Preserve pairing across methods and aggregate TP/FP/FN within scene. Pool counts before computing micro F1, not average individual scene F1. For each of 10000 draws (LCG seed 26121107), sample four scene sessions with replacement within each layout; use the same scene draw for every method, condition and tolerance. Quantiles 2.5/97.5% are linear-interpolated empirical percentiles of paired micro-F1 differences. Leave-one-layout-out sensitivity removes all four sessions in that layout, with no refitting. Report per-layout and per-scene contrasts. The bootstrap does not resample layouts; it also resamples regimes within layout, rather than conditioning on the exact four-regime balance. The resulting intervals are descriptive conditional sensitivity, not physical accuracy, calibrated probability or a confirmatory significance test. The stored fraction_positive uses strict floating-point >0 and can count tiny roundoff differences as positive; do not interpret this field as a p-value or posterior probability.

| Fault condition, matching tolerance | Soft minus reference, pp (percentile range) | Per-bin minus reference, pp (percentile range) | Per-bin minus soft, pp (percentile range) |
|---|---:|---:|---:|
| 1.25 m | +3.85 [+0.70,+7.65] | +3.53 [-0.46,+8.09] | -0.31 [-6.08,+4.77] |
| 0.75 m | -2.56 [-7.41,+0.54] | +1.83 [-1.60,+5.68] | +4.39 [-0.17,+10.20] |

Raw/column/reference/soft/bin fault F1 at 1.25 m: 15.91/29.51/66.67/70.51/70.20%; at .75 m: 6.06/18.03/55.13/52.56/56.95%. All previously published point values reproduced.

At 1.25 m, soft weighting improved pooled F1 in each of the three layouts; omitting any one gives +3.06 to +4.70 pp. Individual scene F1 increases in 4 of 12, decreases in 1, ties in 7. Per-bin clean improvement is entirely driven by layout 1; dropping it eliminates the gain. At .75 m fault tolerance, dropping layout 1 reverses the bin gain to -0.54 pp. No method is consistently better at both tolerances. Per-scene ties can conceal different confusion counts and thus affect pooled F1.

## Caveats and source
Only 12 scene sessions, three layouts, one simulator, same previously analyzed evaluation data, exploratory multiple contrasts without adjustment, and no new hardware observations. Percentile intervals can be unstable for discrete small-cluster data; increasing draws does not increase independent sample size. Do not extrapolate to new layouts or actual physical participants. No per-voxel uncertainty calibration is implied. Bootstrap general reference: Efron, 1979, Annals of Statistics, [DOI](https://doi.org/10.1214/aos/1176344552); DOI resolved to Project Euclid but publisher full text unavailable through the browser; this particular stratified cluster scheme is explicitly defined here, not attributed to the paper.

Read current main README, HANDOVER, docs/research.md, acquisition/calibration contract, experiment log, room simulator, branch README, prior per-bin implementation, audit and row results. Vendor [HMMD documentation](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) unavailable during this iteration; retain previous documented 16x20 nominal shape and 0.7 m gates, not a live verification. Actual Doppler mapping, clutter processing, frame rate and device format remain unmeasured.

Next: background-only diagnostic using independent empty calibration sessions, with altered clutter and interference, then evaluate on fresh independent layouts with predeclared thresholds. Do not mistake target-bearing bins for empty background. Physical simultaneous vs individual sensor recording is still the gating experiment.
