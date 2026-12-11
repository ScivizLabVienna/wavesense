# Reference nuisance projection — 2026-12-11

## Reproduce

From the repository root, research/temporal-fusion, Node.js 22+:

```sh
node research/temporal-fusion/reference-nuisance-tracking.mjs > /tmp/reference-nuisance-tracking-results.json
diff -u research/temporal-fusion/reference-nuisance-tracking-results.json /tmp/reference-nuisance-tracking-results.json
```

Source commit [3ee23eb](https://github.com/ScivizLabVienna/wavesense/commit/3ee23eb9c0bb069431fdf5a4448d3555da2d5dca), result commit [215eb71](https://github.com/ScivizLabVienna/wavesense/commit/215eb717399bb1aca9e3f01880b34b6075a22a67). Derived from tensor-range-association.mjs blob 81af3640ab0dc1fa094d396c622bee080ab7aece and preceding report fc4c027. Main README, handover, research/acquisition/experiment docs, room10m and temporal diagnostic, and track README/source retrieved before changes; main head at comparison 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Branch remains separate (no merge). Two complete V8 runs and a third execution of byte-identical fetched committed source (only console output replaced by return) agreed exactly; committed JSON read back and parsed. Node v22.16.0 exists in separate container but git ls-remote failed DNS resolution, so independent CLI not verified.

Primary source checks 2026-12-11: [Waveshare HMMD Debug Mode](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) indexed vendor excerpt confirms 20 Doppler bins × 16 range gates × 4-byte squared amplitudes, Doppler-major, four-byte header and tail. The author-hosted [Mallat and Zhang (1993)](https://www.di.ens.fr/~mallat/papiers/MallatPursuit93.pdf), DOI 10.1109/78.258082, establishes greedy residual matching pursuit; indexed original paper excerpts verified, direct opens inaccessible. The reference nuisance adaptation here is not a claimed result of that paper. Gate width 0.7 m, Doppler step 0.2 m/s and point-spread shape remain synthetic.

## Intervention

The previous experiment attributed many unmatched outputs to contaminated reference returns. Compare three fixed transformations of the range-integrated residual and of every dictionary atom before the unchanged positive matching pursuit: identity; hard mask of gates within one bin of the three known references (9 of 16 bins); orthogonal projection away from a six-dimensional nuisance subspace. The latter uses Gaussian amplitude templates with width 0.58 bins centered on the known reference gates, plus their first range derivatives (up to scalar factor), orthonormalized with Gram-Schmidt. With orthonormal columns B, P = I - BB^T, so scoring uses (P a)^T (P r) and ||P a||². Both amplitude signs allowed for nuisance subtraction; the target coefficient remains positive. Checks include basis independence, annihilation, nonexpansion, idempotence and residual energy identities. Reference locations and width are fixed from the simulator, not estimated from target truth. The projection deliberately removes information about targets in the same subspace.

All variants retain unchanged thresholds, range-only joint association (raw peak and calibration paths unchanged), constant-velocity tracker and evaluation. No adaptation based on the contamination scenario or future measurements. Fresh seed 9043217 + 10007*modeIndex + 137*rep; six scenes per ten regimes, 48 epochs per scene. Identical deterministic sensor/target generator for each variant, checked seeds and frame counts, no separately hashed tensor contents. 12,363 observation and 3,600 background tensors per variant; 15,963 distinct simulated tensors, 47,889 tensor instances processed across variants per run, 93,719 successful explicit assertions summed across variants. Same scene families as earlier iterations, not independent layouts/physical holdout. Bootstrap seed 743201, 2,000 paired draws stratified by regime, 95% percentile intervals conditional on simulator.

## Results

| Method | TP / FP / FN | Precision | Recall | F1 | ID changes | Fragments | Unmatched coasts |
|---|---:|---:|---:|---:|---:|---:|---:|
| Identity | 4094 / 1137 / 802 | 78.26% | 83.62% | 80.85% | 134 | 134 | 685 |
| Hard mask | 1885 / 644 / 3011 | 74.54% | 38.50% | 50.77% | 140 | 236 | 413 |
| Nuisance projection | 3726 / 407 / 1170 | 90.15% | 76.10% | 82.53% | 121 | 160 | 229 |

Projection reduces false outputs 64.2% and unmatched coasts 66.6%; contamination regimes oneOverlap and twoOverlap jointly fall from 754 to 126 false outputs. F1 delta +1.681 pp, paired interval [+0.209,+3.112] pp. Hard mask delta -30.079 pp, interval [-32.449,-27.833] pp. Projection preserves 282/288 stationary instances, but ordinary crossing TP drops 525 to 481, parallel TP 416 to 306, weak crossing TP 438 to 295. Complete dropout predictions match 29/144 vs 31/144 baseline. Changed-clutter FP 81 vs 87, semantic ambiguity remains. Matched-only velocity RMSE worsens 0.399 to 0.428 m/s (different matched sets). Detector-only counts identity 3792/906/1104, projection 3277/446/1619, mask 1449/604/3447. False outputs are instances, not unique ghost objects; ID changes gap-inclusive, not standard MOT IDSW.

## Decision and caveats

Advance projection as a precision-oriented experimental option, not default. Next test selective per-receiver suppression using only measured reference residual/shape diagnostics, including clean-reference true target overlap and independently varied reference shapes/widths, calibration errors and missing-reference cases. Compare frozen baseline and static projection with no post-hoc scenario labels. Projection assumes unusually accurate reference templates (same nominal width as generator), destroys legitimate evidence, changes noise covariance, and retains original heuristic scoring thresholds. Synthetic overlap artificially occurs at common reference gate indices across receivers; no verified usable reference installations. Association still uses raw peaks and Doppler-dependent calibration. No SDR fusion, no coherent multipath, no physical accuracy or throughput measured. Only new temporal-fusion paths written; no other branches changed.
