# Regional SDR sensitivity and asymmetric motion suppression audit (2026-12-11)

Synthetic receive-only; no Wi-Fi CSI, TX, physical measurement or SDR geometry. Starting fusion revision 99a3b68a04cd96aeb393b263efcea6fe1e02df47. Wilson & Patwari primary author preprint https://arxiv.org/abs/0909.5417 motivates temporal RF power variance on a measured peer-to-peer network, not passive SDR geometric accuracy. Vendor protocol https://www.waveshare.com/wiki/HMMD_mmWave_Sensor rechecked: 20 Doppler x 16 range power values; actual calibration/cadence unknown. One-sided exact binomial inversion reference https://www.itl.nist.gov/div898/software/dataplot/refman2/auxillar/exactbino.htm . These references do not validate this simulator.

## Design and reproduction
`node research/radar-sdr-fusion/regional-sensitivity.mjs > /tmp/regional.json` then compare JSON against committed results. Core executed twice in V8 with identical JSON (25.91 and 25.87 seconds, whole experiment not per-frame latency; Node CLI not independently run). Fresh seed 261213857. Standalone copy of prior weak-reflection generator and frozen logistic maps, changed to one evaluation window per session, four coarse 5x5m quadrants, region-dependent *synthetic* echo field multipliers [1.8,1.2,.25,.05] (not measured or learned map); randomized position, velocity, height and phases. Probes sampled inside quadrants (not boundary coverage). Two-target cases span opposite quadrants. Five paired nodes, two assumed ambient emitters, quantized complex mixed QPSK I/Q with random noise, power-only noncoherent features, synthetic 16x20 radar debug tensors. No source separation, SDR ranging or carrier alignment. Weak echo 0.1 field multiplier (0.01 isolated echo power) paired with clean on identical session seeds, including exact radar support checks.

Independent certification bank: 80 moving-target sessions per quadrant per condition (clean, weak echo, multipath). Fixed prior probability maps, contrast cutoff -4.5 log variance (chosen before run; not independently optimized), asymmetric correction only when eligible SDR contrast is below cutoff. Treat invalid/absent SDR feature as sensitivity failure. One-sided Clopper-Pearson bounds for probability of low/invalid contrast and introduced radar-positive misses per moving probe (unconditional among all moving probes, not conditional on radar detection). Bonferroni alpha .05/24 for all 24 predeclared bounds, thresholds upper absence <=.35 and introduced miss <=.15. Assumes iid simulated sessions within each group; does not certify continuous space, real hardware, unseen nuisances or future drift. Nominal map passes clean only; robust map requires all three conditions. No post-test selection. Empty and stationary controls in test are negative motion, not necessarily unoccupied.

At inference approximate radar-only possible regions via moving-energy range profile from original tensors, 1m horizontal grid and two height slices, retain every quadrant with maximum score >=85% of global maximum. Heuristic support, not calibrated posterior or guaranteed coverage. Require all plausible regions to pass; do not use target truth for inference. Oracle-region ablation explicitly uses truth and is not a deployment candidate. No SDR geometry is added. Radar unavailable => fused probability unknown. Frozen SDR-only and naive/full guarded methods are comparison arms. New negative correction cannot add a positive decision but can remove genuine detections. No recalibration or repeated reuse of observations. Calibration/timing/reference validity remains simplified prior metadata, not an implemented gain/clock/reference estimator.

960 distinct certification sessions, 1056 distinct test session IDs, 1152 test windows (clean/weak paired, not independent). 9984 tensors and 8036352 complex samples total, 506621 counted checks/run, 1983 exact per-arm fallback checks, 96 paired radar checks. 52/352 motion windows with radar available omit at least one true region from heuristic support; mean retained region count 2.41. Candidate region set is not a calibrated confidence set.

## Calibration
| Condition | Region | Low/invalid contrast | New miss | Upper absence | Upper new miss | Pass |
|---|---:|---:|---:|---:|---:|---|
| clean | 0 | 0/80 | 0/80 | 0.074 | 0.074 | true |
| clean | 1 | 0/80 | 0/80 | 0.074 | 0.074 | true |
| clean | 2 | 56/80 | 11/80 | 0.834 | 0.279 | false |
| clean | 3 | 73/80 | 27/80 | 0.978 | 0.503 | false |
| weak_echo | 0 | 69/80 | 21/80 | 0.950 | 0.423 | false |
| weak_echo | 1 | 73/80 | 24/80 | 0.978 | 0.464 | false |
| weak_echo | 2 | 74/80 | 27/80 | 0.984 | 0.503 | false |
| weak_echo | 3 | 74/80 | 25/80 | 0.984 | 0.477 | false |
| multipath | 0 | 0/80 | 0/80 | 0.074 | 0.074 | true |
| multipath | 1 | 0/80 | 0/80 | 0.074 | 0.074 | true |
| multipath | 2 | 0/80 | 0/80 | 0.074 | 0.074 | true |
| multipath | 3 | 0/80 | 0/80 | 0.074 | 0.074 | true |

Nominal map: [true,true,false,false]; robust map: [false,false,false,false].

## Pooled test (different availability for SDR-only; compare radar/fused paired coverage)
| Arm | FP | FN | New FN | Changed probabilities | Unknown | Brier | ECE (5 bins) | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| radar | 75 | 158 | 0 | 0 | 96 | 0.15825 | 0.03161 | 0.62480 |
| sdr | 64 | 352 | 179 | 1152 | 0 | 0.21389 | 0.07781 | 0.13333 |
| naive | 89 | 155 | 19 | 1056 | 96 | 0.15929 | 0.02564 | 0.61755 |
| guarded | 193 | 113 | 21 | 864 | 96 | 0.23314 | 0.15141 | 0.60969 |
| global_down | 54 | 178 | 20 | 416 | 96 | 0.15640 | 0.03130 | 0.60000 |
| nominal_regional | 71 | 162 | 4 | 61 | 96 | 0.15777 | 0.02369 | 0.61990 |
| robust_regional | 75 | 158 | 0 | 0 | 96 | 0.15825 | 0.03161 | 0.62480 |
| oracle_region_ablation | 73 | 160 | 2 | 81 | 96 | 0.15730 | 0.02026 | 0.62237 |

### Clean
| Arm | FP | FN | New FN | Changed probabilities | Unknown | Brier | ECE | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| radar | 5 | 18 | 0 | 0 | 0 | 0.15139 | 0.06080 | 0.54902 |
| sdr | 0 | 32 | 14 | 96 | 0 | 0.20252 | 0.07500 | 0.00000 |
| naive | 2 | 21 | 3 | 96 | 0 | 0.14321 | 0.09476 | 0.48889 |
| guarded | 0 | 15 | 4 | 96 | 0 | 0.11393 | 0.10855 | 0.69388 |
| global_down | 0 | 22 | 4 | 73 | 0 | 0.14872 | 0.13228 | 0.47619 |
| nominal_regional | 3 | 19 | 1 | 9 | 0 | 0.14681 | 0.07485 | 0.54167 |
| robust_regional | 5 | 18 | 0 | 0 | 0 | 0.15139 | 0.06080 | 0.54902 |
| oracle_region_ablation | 5 | 18 | 0 | 14 | 0 | 0.14588 | 0.06880 | 0.54902 |

### Paired weak echo
| Arm | FP | FN | New FN | Changed probabilities | Unknown | Brier | ECE | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| radar | 5 | 18 | 0 | 0 | 0 | 0.15139 | 0.06080 | 0.54902 |
| sdr | 0 | 32 | 14 | 96 | 0 | 0.22942 | 0.09356 | 0.00000 |
| naive | 2 | 21 | 3 | 96 | 0 | 0.15904 | 0.10637 | 0.48889 |
| guarded | 0 | 25 | 7 | 96 | 0 | 0.19020 | 0.17142 | 0.35897 |
| global_down | 0 | 25 | 7 | 88 | 0 | 0.18652 | 0.16392 | 0.35897 |
| nominal_regional | 3 | 21 | 3 | 16 | 0 | 0.16567 | 0.06032 | 0.47826 |
| robust_regional | 5 | 18 | 0 | 0 | 0 | 0.15139 | 0.06080 | 0.54902 |
| oracle_region_ablation | 5 | 20 | 2 | 26 | 0 | 0.17476 | 0.06730 | 0.48980 |

See JSON for every condition and probe region. Never promote empirical certification as guarantee for unmeasured scenes. Candidate support omissions and unknown drift are separate safety failures. These are room-motion probabilities from frozen synthetic logistic maps, not occupancy probabilities or independently calibrated physical posterior. Diagnostic replay explicitly has unknown geometry, acquisition interval and generation, original reference lease and dependencies only when correction occurs, ineligible for live display. No TD transport implementation. Next: independently validated range-Doppler candidate sets/coverage, reference/gain/clock metadata and nonlattice spatial calibration; report conditional sensitivity and new misses on held-out layouts and physically verified probes before enabling spatial likelihood. Production geometric SDR fusion disabled.

## Cross-track review
Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README/HANDOVER/index; radar 4d3b8dab485b43f3476db8c6c9b6e0aade390337 frequency-resolved loss guard fails under receiver-specific gain; temporal 73d78f0259157fa9a7be8bdb5e24b8cbd67acd29 fractional interval support bounds not arbitrary filters; SDR 9656197aca1a5b8215af2a3af4f569b68be4f13d warmup with fresh epoch-bound support; visualization 1b5267e382fb0a5fa79be76ef91bd0e394b77e33 equal capacity control lanes, no immediate remote invalidation; literature dc54b132d9f700868e170e3c86f712258f9dd06c nonlattice independent spatial certificate remains fallible; hardware 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d synthetic paired metadata contract, no verified radar UART or concurrent SDR/UART; checked issue #3 and PRs #1/#5. Do not equate host receipt with acquisition time. No changes outside this research directory. No automatic merge.

## Specificity and conservative provenance follow-up
The committed code was re-fetched, extended with diagnostic counts and re-executed in V8 (25.51 s). All previously committed numerical metrics and counted assertions reproduced exactly. This adds a specificity audit rather than changing the inference policy. Counts of eligible high-contrast windows (not a classifier or geometric evidence):

| Condition | Empty | Stationary | Moving |
|---|---:|---:|---:|
| clean | 2/32 | 2/32 | 19/32 |
| weak_echo | 2/32 | 2/32 | 4/32 |
| weak_radar | 5/32 | 2/32 | 21/32 |
| two | 5/32 | 1/32 | 32/32 |
| common_burst | 9/32 | 11/32 | 25/32 |
| hidden_offset | 32/32 | 32/32 | 32/32 |
| multipath | 32/32 | 32/32 | 32/32 |
| dropout | 1/32 | 0/32 | 17/32 |
| expiry | 0/32 | 0/32 | 0/32 |
| revocation | 0/32 | 0/32 | 0/32 |
| hidden_move | 32/32 | 32/32 | 32/32 |
| radar_outage | 2/32 | 0/32 | 19/32 |

The moving-target-only probe bounds are sensitivity and incremental-miss bounds, not specificity bounds. In particular, multipath may pass all moving-probe certificates because nuisance contrast is high even without genuine motion. A good certificate must independently control negative windows and evaluate conditional new-miss risk among radar-positive cases, not just unconditional moving-window risk. Seed separation creates distinct simulated sessions; formal independence of a deterministic pseudorandom bank and transfer to real rooms are assumptions, not established properties. Region multipliers and the 85% support rule are intentionally artificial stress fixtures; cannot infer which physical room quadrants are observable. The nominal map admits some unsafe corrections even in clean conditions. The robust map makes no correction; do not promote either. A failed gate does not imply free space.

Replay example now explicitly identifies all captured SDR receivers that could affect subset selection, the selected subset and the radar inputs separately; the selected SDR lease is not a full dependency lease. Acquisition intervals, complete dependency validity, correlation group, reference epoch and generation remain unknown. No live display or schema compatibility claim. Independent Node CLI and actual TouchDesigner execution remain outstanding. Initial attempt had a duplicate variable declaration; corrected before execution/commit; no metrics from failed attempt used.
