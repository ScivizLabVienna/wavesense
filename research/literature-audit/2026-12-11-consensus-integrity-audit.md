# Literature transfer audit 18 — subset consistency is not occupancy proof (2026-12-11)

Read main README (blob 6e972a7407e46c03f75ed2b38453d55dfeeba2ec), all three docs, room10m and placement-diagnostic source; own prior UART integrity, posterior support, stationary ambiguity, transfer and illumination audits. Existing branch starting SHA 753a797b180a608fa3bd814f7cdb58ba393cea65. No other track or main modified.

## Source audit

- He et al., [EA-TM-CFAR with cross-channel consistency screening for 3T8R cascaded 24 GHz automotive radar](https://doi.org/10.1038/s41598-026-81753-x), Scientific Reports, published 26 Nov 2026 (accepted 17 Nov). Publisher-indexed accepted-version abstract inspected; direct page retrieval failed. Simulated detection probability 0.875 at 12 dB in mixed clutter; annotated chamber detection probability fell from 0.978 to 0.916 after screening while non-target candidates/frame fell from 1.548 to 0.326. Author-reported, not reproduced. Input is a cascaded 3-TX/8-RX automotive system, 24 observations, not five independent single-channel nodes. No author implementation verified. Transfer hypothesis: cross-view consistency can suppress incompatible candidates but must be evaluated against detection loss. Do not copy thresholds, range or performance.
- Dorndorf et al., [Graph Theoretical Outlier Rejection for 4D Radar Registration in Feature-Poor Environments](https://arxiv.org/abs/2604.14857), submitted 16 Apr 2026. Primary abstract retrieved; uncertainty-aware pairwise consistency in ICP on 4D automotive radar point detections in a mine. Authors report 29.6% lower relative position error on 1 m segments and up to 55% on 100 m segments vs GICP without consistency screening. Not a fixed-room occupancy experiment; no verified author implementation. Transfer uncertainty-aware consistency, not point correspondences or numerical performance.
- Unverified candidates: [Penalized Likelihood Approach to Outlier Detection in Regression Data and Its Use for Range–Doppler Radar Imaging](https://doi.org/10.1109/TRS.2026.3753405), indexed 12 Nov 2026; [Nonlinear Joint State and Noise Estimation under Packet Dropouts and Additive Measurement Corruption](https://arxiv.org/abs/2611.21045), indexed 16 Nov 2026. Primary pages inaccessible; no results or code imported. No newer directly verified method establishes our hardware capability.
- [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), manufacturer documentation retrieved: nominal 0.7 m gates, 20 Doppler × 16 range × 4-byte power values, Doppler-major layout; 1288 bytes including framing. Actual board/firmware and Doppler calibration not verified. Prior 3DPS reference remains quarantined, not resolved in this focused search.

## Experiment

Run from repo root:

```sh
node research/literature-audit/consensus-integrity-audit.mjs > /tmp/consensus-integrity-results.json
diff -u research/literature-audit/consensus-integrity-results.json /tmp/consensus-integrity-results.json
```

[Source](consensus-integrity-audit.mjs), [results](consensus-integrity-results.json). Seed 26121109, 2880 independently generated windows across two layouts and six conditions, 240 each; 1600 candidate grid cells. 3003 assertions each run. Two exact JS executions and a third execution of the fetched committed source produced identical results. Node v22.16.0 available locally but direct git access failed DNS; the Node CLI commands above were not executed here. No hardware throughput measured.

Synthetic single stationary scatterer at fixed known z=1.1 m (a deliberately favorable model restriction); x/y independently uniform on [2,8] m. All sensors always visible in this region; one peak range per sensor assumed available. Grid 0.25 m, 0.7 m floor quantization, 0.12 m prequantization Gaussian noise, saturation to bin 0..15. This is not a full RD tensor decoder or physical corruption model; faults replace one or two range-bin indexes with a modulo-16 displacement of 3..13 bins, not UART bit flips. Dropout explicitly null. Empty/random case supplies uniform independent false peaks; empty/consistent case supplies the same distribution of peaks as clean targets but with no real target (constructed non-identifiability, not a measured clutter occurrence rate). Truth and corruption labels never enter inference; all candidates have fixed z by design.

For each sensor define the residual as distance from predicted range to the observed bin interval. Compare all-sensor squared residual minimization, discard-largest-squared-residual minimization, and sets of candidates within 0.18 m of at least k=3,4,5 intervals. Emit the bounding-box center only if nonempty and half-diagonal <=1 m. No probability interpretation; the bound is for the finite candidate set, not actual truth. L2 methods always emit, with deterministic grid-order tie break. Consensus methods can abstain. Fixed thresholds chosen illustratively before execution; no physical calibration or independent threshold tuning.

Pooled over both layouts (480 windows per row); numbers are correct within 1 m / emitted, for empty rows false emissions / 480:

| Condition | All L2 | Trim one | Consensus 3 | Consensus 4 | Consensus 5 |
|---|---:|---:|---:|---:|---:|
| Clean | 480/480 | 478/480 | 0/0 | 461/461 | 479/479 |
| One corrupted | 34/480 | 480/480 | 104/104 | 472/472 | 0/0 |
| Two corrupted | 22/480 | 25/480 | 193/193 | 0/29 | 0/0 |
| One missing | 480/480 | 426/480 | 203/203 | 478/478 | 0/0 |
| Empty, random peaks (false) | 480/480 | 480/480 | 170/480 | 33/480 | 0/480 |
| Empty, consistent ghost (false) | 480/480 | 480/480 | 0/480 | 463/480 | 479/480 |

Negative finding: four-sensor consensus does not guarantee correctness; all 29 emissions under two corrupted bins were >1 m wrong, because an incompatible false subset can give a compact candidate set. Three-sensor support is too permissive to localize any clean case with the chosen envelope rule, though it abstains in most dual-fault cases and has correct emitted estimates there. Five-sensor agreement is extremely brittle to missing data. No single support threshold solves both random faults and coherent ghosts. Trim-one performs well only in the deliberately matched one-fault case and has no absence gate. Do not deploy any of these as occupancy confirmation.

## Ranked next hypotheses and falsification

1. Preserve raw frames and integrity flags; calibrate per-sensor residual distributions from known reflectors, with single-node capture followed by simultaneous capture. Falsify independent fault model with correlated residual tests and deliberately injected offline bit errors. Quantify detection loss separately from false emissions; hold out sessions and layouts.
2. Expose candidate support mask, alternative subset hypotheses and abstention to the temporal/visualization tracks. Compare adaptive support rules against fixed four-of-five, not only against unconditional least squares. Reject if held-out false occupancy or false absence worsens; include missing frames, real multi-target associations and stationary people.
3. Investigate causal persistence of competing subsets, but do not use repeated agreement as independent proof. Validate against physically surveyed independent reference trajectories and empty-room changes. A coherent ghost can survive arbitrary repeated agreement.
4. Keep SDR geometry disabled until calibrated authorized receive-only evidence supplies independently tested incremental utility. Generative geometry must remain inferred.

No physical observations, no transmitter use, no raw data or personal data committed. This synthetic diagnostic assumes correct peak extraction, one target at a known height, static synchronized frames, known geometry, independent noise and simplified faults. Results are not real occupancy accuracy or hardware failure probabilities.
