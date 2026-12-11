# Soft receiver reliability weighting — 2026-12-11

## Decision
Retain unweighted consistency-filtered pursuit as the default. Soft weighting is a candidate for further independently seeded evaluation, not a proven fault detector. Correct the previous omission comparison by applying the same minimum-three-view acceptance rule to every pursuit method. Even with this correction, omission loses useful geometry; the oracle soft-weight result motivates independent hardware diagnostics rather than harder residual-based fault alarms.

## Reproduction
`node research/radar-inversion/soft-receiver-weighting.mjs > /tmp/soft-receiver-weighting.json`
Compare with [committed results](soft-receiver-weighting-results.json). [Code](soft-receiver-weighting.mjs) pins parent heldout-receiver.mjs blob 9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6. Exact experiment body executed twice in JS runtime, including re-fetch from branch, complete JSON byte-identical. 521 counted assertions including six inherited algebra tests, row counts, bounds, and weight fixture tests; additional inherited residual reconstruction and energy identities execute within pursuit. Node CLI wrapper not independently run. Current main README, HANDOVER, research plan, acquisition/calibration contract, experiment log, room simulator, branch README and preceding receiver diagnosis audit consulted.

## Synthetic design
Eight new scenes, two layout families, two frames per scene, paired clean/fault conditions (32 evaluated frames, 96 target instances; not 96 independent targets). Seeds 26124117 + 719*layout + 137*regime_index; mixed, stationary, moved furniture, dropout. 12 empty reference frames per session; paired conditions reuse random draws. Geometry/beam/gain/PSF mismatch retained. 0.7 m candidate grid; assumed 0.2 m/s Doppler spacing. Fault is a positive Gaussian lobe on one available receiver with seed-dependent location and amplitude drawn from .4, 1.2, 2.4 arbitrary power units; no claim that this is a physical interference process. During dropout there are only four live receivers before any additional omission. No time-varying interference within a tensor, clipping, or coherent cancellation.

Initial fit and shortlist unchanged. For receiver i calculate full-fit signed residual mean square times empty-calibration weight squared. Divide by the median of other available receivers. Use w=max(.25,1/sqrt(max(1,ratio/2))) in a second weighted pursuit, keeping original shortlist. A ratio >2 triggers hard omission of the worst receiver in comparison method; hard omission regenerates shortlist. These fixed illustrative parameters are not calibrated and no session-level false-alarm guarantee is claimed. Oracle hard and oracle soft know planted fault identity; oracle soft sets only that receiver's weight to .5. The same >=3 supportive views and original-unit signed predictive reduction >=4 criterion applies to all pursuit outputs: convert weighted c,n back by w² before computing consistency; omitted receivers have no vote. Same weighted stop and amplitude thresholds retained, so reweighting alters stopping as well as atom ranking. No evaluation truth used by automatic methods.

## Results
| Method | Clean F1 1.25m | Fault F1 1.25m | Fault F1 .75m |
|---|---:|---:|---:|
| Raw | 19.32% | 21.59% | 5.68% |
| Height column | 27.10% | 25.32% | 13.92% |
| Consistency >=3 | 75.00% | 67.96% | 48.54% |
| Soft | 75.73% | 74.00% | 50.00% |
| Hard | 75.51% | 66.67% | 45.83% |
| Oracle hard | 75.00% | 66.67% | 57.78% |
| Oracle soft | 75.00% | 78.85% | 67.31% |

Fault soft 37 TP / 15 FP / 11 FN vs baseline 35/20/13. Stationary matches unchanged 19/24 at 1.25 m. At .75 m clean F1 falls 59.62% to 58.25%; matched mean error at 1.25 m fault increases from .593 to .608 m. Not a fine localization improvement. Soft downweights at least one receiver in 3/16 clean and 8/16 fault frames; planted receiver ranked worst in 7/16 fault frames, downweighted in only 6/16. Independent hardware fault evidence could be more useful than full-fit residual magnitude. Oracle results are non-deployable diagnostics, not bounds on all possible algorithms. Small paired sample, only two sensor placement families, no uncertainty intervals or significance claims. Per-regime and per-frame results included.

## Sources and next falsification
[DART author project](https://wiselabcmu.github.io/dart/) checked 2026-12-11; measured motion/pose and radar novel-view rendering, not evidence for fault detection or this receiver weighting. Vendor [HMMD wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) unavailable on this run; prior branch audit records documented 20 Doppler x 16 range gates x four-byte squared amplitude, not actual firmware measurements. No new paper performance claim. No SDR fusion, experimental RF transmission, raw physical data or throughput claims.

Next: compare per-bin robust residual losses with per-view weighting on more independent scenes and variable fault strengths; quantify sensitivity to highly directional true target returns, and test weight inference on independent background-only bins rather than suppressing an entire receiver. Keep dropout geometry and support counts explicit. Physical validation requires actual firmware capture, synchronized calibrated reflector trials, measured interference and independently observed receiver health.
