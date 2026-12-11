# Iteration 12 — fixed extended-scatterer template (2026-12-10)

Previous branch head 74601c0e55fe039e3111e913084cd057bc7c7ba3; source derived from receiver-heldout-count.mjs blob ace28725713b68ba46e16f9628f21f56c426f4e9. Reviewed current main README and docs/research.md, acquisition-calibration.md, experiment-log.md, room10m.mjs, temporal-diagnostic.mjs and previous track README/results/source. Main tree 0e0b8c44c825c907d722a314da9c2ce59f094e4b (tree SHA). Run from root:

```sh
node research/temporal-fusion/extended-template-count.mjs > /tmp/extended-template-count-results.json
diff -u research/temporal-fusion/extended-template-count-results.json /tmp/extended-template-count-results.json
```

Two exact deterministic V8 executions of the source (console.log replaced by return) agreed. 641 assertions. Node CLI not independently executed. Source and result file use the same JSON formatting plus trailing newline.

Primary context: Granström, Baum, Reuter, [Extended Object Tracking: Introduction, Overview, and Applications](https://arxiv.org/abs/1604.00970), preprint March 14 2016, [journal December 2017, 12(2), 139–174](https://isif.org/media/extended-object-tracking-introduction-overview-and-applications). Abstract verified December 10 2026: multiple spatially distributed observations per extended target motivate extent-aware models. Their point-measurement random matrix / star-convex approaches are not our range-Doppler power-template model. No implementation or numerical reproduction claimed. Vendor debug documentation inaccessible in this run; use prior documented 16×20 hypothesis only.

Compare one or two point atoms against one or two fixed weighted multi-scatterer templates, same centers/velocities, same positive amplitude threshold, same two-atom restricted search, no xy suppression, same train/rotating held-out receiver decisions as iteration 11. Template weights sum to one; each component shares velocity. Template offsets differ from generator. Synthetic generator randomizes scattering weights and yaw independently each frame, includes a broad single-target variant, retains ghost and changed-clutter surrogates. 20 fresh scenes, two nominal layouts, eight frames each, 800 generated tensors (16 unavailable in dropout). Same observations for both methods. No oracle inputs. Training-only and receiver-validation choices are compared; held-out receiver is used for model selection, not an independent predictive evaluation. Illustrative, not calibrated, thresholds and scatterer geometry. Exact extended template amplitude and held-out invariance tests added; pair SSE identity inherited. Grid is 0.7 m xy, two heights, nine velocity options.

## Results

| Method | Exact count /160 | Overcount | Undercount | TP/FP/FN at 0.75 m | F1 |
|---|---:|---:|---:|---:|---:|
| point_train | 110 | 49 | 1 | 187/61/13 | 83.48% |
| extended_train | 111 | 48 | 1 | 188/59/12 | 84.12% |
| point_holdout | 109 | 24 | 27 | 163/27/37 | 83.59% |
| extended_holdout | 110 | 23 | 27 | 164/25/36 | 84.32% |

Stationary target vs newly introduced stationary clutter cannot be distinguished reliably by count or a static spectral template alone. No tracking, identity or physical resolution claim. Fixed extension may merge close people or split extended returns; results limited to this bank. Do not equate atom count with person count. Next compare model mismatch, temporal persistence of extent and calibrated negative controls before integrating into tracker. No SDR fusion, no physical measurements or throughput claim. No transmission, raw recordings or personal data. Only temporal-fusion paths changed.
