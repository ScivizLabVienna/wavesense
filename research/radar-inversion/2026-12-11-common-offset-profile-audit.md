# Common-offset profile — 2026-12-11

Synthetic only. Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README, unified sensing/acquisition/research docs, room baseline and radar-SDR fusion README read; previous paired-link pursuit and joint nuisance audit inspected. Branch parent bb9e60b268c954ce8ca923ac5d1b9c8a1ca09f25. Hardware draft PR #1 still reports USB diagnostics, no verified radar UART activity; coordination issue #3 includes mixed-IQ and gain-confounding results from other tracks. No measured concurrent UART/SDR, source identity or geometry.

Run from root: `node research/radar-inversion/common-offset-profile.mjs > /tmp/common-offset-profile.json`. Wrapper pins previous and parent blob hashes. Executed transformed computational body twice in JS runtime; serialized results identical. Independent Node CLI blocked by DNS in container. 2751 counted assertions plus inline parent checks. Fresh seed formula 261219913+997*layout+179*regime_index, 12 independent synthetic scenes across three layouts, 24 distinct radar frames, 6 paired SDR conditions (144 frame evaluations), 2016 method/tolerance rows. Keep original guarded weight 1 and radar candidate gating; extra variant removes mean link residual before applying same clipped loss. For quadratic loss this exactly profiles a free common offset; clipping AFTER centering is a heuristic, not the exact optimum of clipped loss. A free offset loses common spatial information and cannot estimate independent per-node gain from a single five-link snapshot. No target count or truth used by inference. The direct feature-level shift fixtures verify invariance; the IQ-derived common-bias condition includes nonlinear additive noise so exact feature-level invariance need not imply identical reconstruction. The new local_bias condition shifts one receiver 1.5 dB. Original simulator still assumes independent optimistic source monitor, known source geometry, positive attenuation, no real mixed-source reference extraction. No real SDR geometry established. No RF TX, raw records or identifiers.

Primary sources: [Golub & Pereyra 1973 publisher](https://epubs.siam.org/doi/10.1137/0710036), verified abstract, variable elimination precedent (not a replication). [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), verified debug payload 20×16×4 bytes, range-fast sequence; 1288 bytes at assumed 115200 baud 8N1 -> 111.8ms wire floor, not actual cadence. Actual firmware, scale, bin calibration remain unmeasured.

## F1 (%) at 1.25 m

| Condition | Raw | Column | Radar | Naive | Guarded | Profiled | SDR only |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| nominal | 14.63 | 25.00 | 66.67 | 68.80 | 69.42 | 70.00 | 12.50 |
| switch | 14.63 | 25.00 | 66.67 | 64.52 | 66.12 | 68.33 | 12.82 |
| invalid | 14.63 | 25.00 | 66.67 | 66.67 | 66.67 | 66.67 | 0.00 |
| unflagged_shift | 14.63 | 25.00 | 66.67 | 70.49 | 70.00 | 72.27 | 8.00 |
| common_bias | 14.63 | 25.00 | 66.67 | 67.23 | 65.55 | 70.00 | 11.43 |
| local_bias | 14.63 | 25.00 | 66.67 | 69.42 | 69.49 | 70.59 | 2.67 |

At .75m: nominal radar 46.67%, guarded 46.28%, profiled 48.33%; common bias radar 46.67%, guarded 47.06%, profiled 48.33%; local bias radar 46.67%, guarded 45.76%, profiled 45.38%. All 24 invalid-reference frames give exact radar-only profile fallback. Results descriptive only, 12 scenes; not population estimates. Full rows and metrics in results JSON. Do not select production parameters from these held-out comparisons. Keep radar-only default. Next: independent calibration of per-receiver gain and map observability, evaluate common/differential nuisance on mixed IQ with no optimistic reference monitor.
