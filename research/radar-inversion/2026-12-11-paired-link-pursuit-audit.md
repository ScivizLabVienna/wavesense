# Joint candidate ranking — 2026-12-11

Synthetic only. Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 read (README, all four docs, room baseline and noncoherent fusion); previous paired-link refinement and heldout receiver implementation read. Hardware PR #1 head 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d still reports USB bench diagnostics and no verified radar UART activity. Issue #3 includes other tracks' paired results, not physical measurements.

Run `node research/radar-inversion/paired-link-pursuit.mjs > /tmp/paired-link-pursuit.json`. Source pins the same heldout-receiver blob. Experiment function executed twice in JS runtime, identical serialized outputs; CLI not independently run. Seed formula 261211731+997*layout+179*regime_index; 12 independent synthetic scenes, 24 distinct frames, five paired SDR conditions, 120 frame evaluations, 1440 rows. The SDR generator creates two known-source hypotheses with independent optimistic monitor bursts and 64 complex samples per burst, not actual separable references. Expired reference values explicitly unavailable. Additional common gain bias 1.5 dB. No payloads, identifiers, RF TX, hardware data or physical accuracy claims.

Rank radar-supported atoms by sqrt(radar energy reduction)/0.05 + lambda * decrease in mean clipped SDR power-ratio loss. Lambda 1 guarded, 4 ungated first-source comparator (different strength and source selection, not isolated gate ablation). Retain radar amplitude and stopping requirements, same consistency filter; residual energy invariant retained. SDR-only uses grid, greedy capped loss and 0.25 complexity penalty, heuristic not tuned. Source rank uses previous hysteresis and injected confidence metadata; one correlated source group. Changed count is frames with changed serialized output, not matched geometry. No calibrated likelihood or geometric capability claim. Original detector stays default. Candidate positions used in predicted link sum include centroid heights of prior selected peaks, including weak fits later filtered; next work should jointly refit consistent atoms and test uncertainty under stronger model mismatch.

Primary sources: [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), checked 2026-12-11: documented 20×16 four-byte squared amplitude, 0.7m nominal gates, 115200 baud default; 1288 bytes at assumed 8N1 -> 111.8ms wire floor, not measured cadence. [Wilson and Patwari VRTI preprint](https://arxiv.org/abs/0909.5417), primary abstract and model checked: variance-based RSS with a 34-node network, not evidence for five passive ESP receivers or our mean attenuation feature.

## Aggregate F1 at 1.25m

| Condition | Raw | Column | Radar | Naive | Guarded | SDR-only |
|---|---:|---:|---:|---:|---:|---:|
| nominal | 8.13% | 18.75% | 82.88% | 85.71% | 84.68% | 13.64% |
| switch | 8.13% | 18.75% | 82.88% | 85.71% | 82.88% | 11.36% |
| invalid | 8.13% | 18.75% | 82.88% | 82.88% | 82.88% | 0.00% |
| unflagged_shift | 8.13% | 18.75% | 82.88% | 82.88% | 82.88% | 11.36% |
| common_bias | 8.13% | 18.75% | 82.88% | 78.26% | 81.42% | 2.86% |

2024 counted assertions plus inline pursuit invariants. Results are descriptive, only 12 scenes; not a statistically independent 120-scene evaluation. See per-frame results. Do not select production parameters from these held-out comparisons.
