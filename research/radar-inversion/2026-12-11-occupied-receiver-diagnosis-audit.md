# Occupied-reference receiver diagnosis — 2026-12-11

## Decision

Do not automatically exclude a receiver using the proposed leave-one-out (LOO) energy alarm. Even oracle identification followed by the current four-view pursuit did not improve aggregate detection. Keep all valid receivers in the existing consistency-filtered baseline; report diagnostic disagreement without treating it as proven hardware fault. This experiment extends the previous occupied drift guard and the independent fold prediction experiment, not the live system.

## Reproduction

```sh
node research/radar-inversion/occupied-receiver-diagnosis.mjs > /tmp/occupied-receiver-diagnosis.json
```

[Code](occupied-receiver-diagnosis.mjs), [complete results including per-frame data](occupied-receiver-diagnosis-results.json). The script checks the Git blob SHA of the pinned parent heldout-receiver.mjs (9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6) on Node. Branch tip before increment: 5bd4bf53a6c0807a9c6b3141c802d0e8dac9a147. Current main README, acquisition/calibration contract, research plan, experiment log, room simulator, prior occupied-guard and held-out receiver audits read. Executed exact experiment function twice in the available JS runtime, including re-fetching the committed source and results; complete JSON matched exactly. 82 explicit counted assertions (6 inherited algebra, 72 shape/count, 4 paired pre-fault), plus inherited residual/telescoping and held-out perturbation checks. Node executable exists locally, but GitHub DNS resolution blocks local checkout, so Node CLI and blob-check wrapper were not independently executed.

## Design

Synthetic additive power model only, 16x20, nominal 0.7 m gates and assumed 0.2 m/s Doppler bins. Retain the existing two sensor geometry families, beam/pose/gain/kernel mismatch, randomized furniture, extended scatterers and delayed-reflection surrogate. Coarser 0.7 m grid chosen for computational cost; not sensor resolution. No changing furniture or dropout in this increment; prior dropout failure remains relevant. 12 independent empty calibration frames per simulated session. Four occupied calibration layouts (seed 26122101 + 521*layout + 109*replicate; two layouts, two replicas) and four separate evaluation layouts (26123113 + 617*layout + 127*replicate), each with three targets and three frames. Replicate 0 is mixed (one stationary), replicate 1 all stationary. Each evaluation layout has paired clean/fault conditions with identical random draws: 24 evaluated frames (72 target instances), 12 occupied reference frames, 180 held-out receiver evaluations including reference, and 57,600 held-out spectral bins. Pre-fault paired frames are not independent; only four distinct test scenes. A positive synthetic Gaussian lobe (peak 1.2 in arbitrary power units; range index 4+bad, Doppler index 11; widths 0.9 and 1.1 bins) is added only to receiver (seed >>> 3) % 5 after frame 0, not to empty reference or prior frames. This is a fixed interference-shaped additive perturbation, not calibrated RF interference, and does not model phase, clipping or mutual chirps.

For each receiver, exclude its live data before backprojection, shortlist selection and pursuit, then evaluate signed held-out tensor residual using independent empty calibration and the fitted nominal atoms. Score = squared residual energy * calibration weight^2 / 320; compare against the same score using the full-input fit (in-sample comparison). Also divide each score by median of the four other receiver scores. These are heuristic diagnostics, not probabilities. Per method threshold is the maximum across the 12 reference frames and all five receivers; no evaluation truth involved. Alarm on any score above threshold; identify maximum-score receiver. No persistence or adaptation. Compare alarm-triggered omission with full-input consistency >=3; an oracle omits the planted receiver only on fault frames. Omission uses the pre-existing unfiltered four-receiver pursuit output, not consistency >=3; thus detection differences confound receiver omission and output filtering. It is not a controlled comparison of omission alone. Scores from folds are dependent and faults in training receivers can corrupt predictions for otherwise healthy receivers.

## Results

| Diagnostic | Clean alarms / 16 | Fault alarms / 8 | Correct fault alarms / 8 | Wrong fault alarms / 8 |
|---|---:|---:|---:|---:|
| LOO energy | 5 | 5 | 2 | 3 |
| LOO relative energy | 5 | 3 | 2 | 1 |
| Full-fit energy | 6 | 5 | 3 | 2 |
| Full-fit relative energy | 5 | 2 | 2 | 0 |

All four methods ranked the planted receiver highest in 5/8 fault frames (including those below alarm threshold). Clean counts include the four paired pre-fault observations. Neither LOO score outperformed full-fit energy on correct alarms. LOO relative false alarms 5/16; correct identification with alarm only 2/8. No significance claim, nor a claim of calibrated false-alarm control.

| Detection F1 at 1.25m | Clean sessions | Fault sessions (includes pre-fault frames) |
|---|---:|---:|
| Raw | 18.18% | 16.67% |
| Height column | 26.55% | 25.64% |
| Consistency >=3 | 80.00% | 72.94% |
| LOO energy alarm omission | 74.42% | 55.91% |
| LOO relative alarm omission | 74.42% | 62.92% |
| Full-fit energy alarm omission | 76.19% | 55.56% |
| Full-fit relative alarm omission | 75.29% | 69.77% |
| Oracle omission | 80.00% | 65.91% |

Oracle stationary recall during the fault sessions is 21/24 versus 23/24 for no omission. Full-input consistency remained the strongest method, but oracle comparison is confounded by differing output filters. No held-out physical recording, calibrated uncertainty or runtime benchmark.

## Primary sources and next falsification

Rechecked vendor [HMMD wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), 2026-12-11: documented 20 Doppler x 16 range gates x four-byte squared amplitude, range-fast wire order. Real device, mapping, units and throughput still unknown. Rechecked [DART author project](https://wiselabcmu.github.io/dart/) (CVPR 2024): measured pose/velocity and novel-view range-Doppler rendering, not sensor fault localization or proof of transfer to this static sensor array. No new paper performance claim.

Next: make the omission comparison fair using the same output acceptance rule on four and five receivers, then test soft per-view robustness versus complete exclusion. Calibrate independently across moving/static reflectors and strong directional scattering, include dropout and changes in furniture, random fault strengths/locations and persistent faults. Evaluate false alarms and receiver identification with independent session-level splits; use known hardware diagnostics (sequence loss, saturation, calibration pulses) when available. Do not label reconstruction residual as a sensor fault without independent corroboration. No SDR fusion, no experimental SDR transmission, no private recordings or measured hardware performance.
