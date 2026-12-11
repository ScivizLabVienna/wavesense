# Fractional acquisition support and positive-only SDR evidence — 2026-12-11

## Context
Read main README, unified-sensing/acquisition-calibration/research/experiment-log docs, main temporal diagnostic, SDR reference and noncoherent fusion code and README; own README, preceding interval and edge audits, issue #3 and draft hardware PR #1. Main head 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8; own starting head e2749a47e22e27fcb3a6a29aa3fce5bca364f118. Hardware PR reports bench USB bridge only, no verified radar UART or concurrent SDR. Parallel fusion's weak-reflection falsification in issue #3 reports negative SDR score corrections can suppress motion at weak echo amplitudes; therefore test explicitly positive-only evidence. No hardware agent edits.

Primary context: [Wilson and Patwari author preprint](https://arxiv.org/abs/0909.5417), abstract rechecked Dec 11; link-power variance for motion in peer-to-peer measurement network, not evidence for passive mixed IQ geometry. [Vendor protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) rechecked Dec 11: 20 Doppler × 16 range × 4-byte amplitude-squared payload with 4-byte header and tail, 70cm nominal gates, default 115200 baud. Installed firmware/calibration not verified, .2 m/s Doppler spacing hypothetical.

## Method
Adapted prior edge-bounded simulation (blob b0119a57a14a176016263f981a7f6258354fa2df) using fresh seed 2612111711, 20 held-out regimes, 3 labels, 2 windows per session. Five paired nodes; radar tensor energy and mixed QPSK I/Q with noise, static/moving scatterers, separate calibration. 16 nominal 20ms tiles, 1ms power subcells with 3ms guards, 8 illustrative sample atoms per subcell. Not measured waveform bandwidth, cadence or continuous capture. Actual fractional clock offsets ±.65ms within reported ±.8ms; hidden ±2.4ms offsets, known positive power-window mixture at ±.35ms within reported ±.4ms, hidden ±.8ms filter-support fixture and unknown filter metadata. Sharp common bursts in these regimes. **Filter model is convex mixing of shifted rectangular POWER averages, not an arbitrary complex RF filter or impulse-response bound.** No inference from actual offset or filter support beyond reported metadata.

Given only cell totals and nonnegative power, for a candidate fractional window lower-bound by fully included cells, upper-bound by every intersecting cell. Evaluate endpoints and all integer breakpoints and intervening midpoints for all allowed shifts; no interpolation/uniform-within-cell assumption. Same bounds enclose any convex mixture within that shift set. Clock + filter bounds add conservatively; missing/invalid support abstains. Lower and upper pairwise adjacent-time double-difference contrast using interval arithmetic; feature log mean square interval. Offline atom integrals check containment for actual fractional timing and mixture; hidden violations counted separately. Finite atom surrogate, exact arithmetic up to floating tolerances; no confidence calibration. No proof for unbounded subcell support, gain drift or unknown true clock errors.

Same fitted nominal logistic model for full-weight positive-only policies: nominal max(radar, fused); robust max(radar, worst fused score over admissible SDR feature interval), using fitted coefficient sign. Robust cannot decrease radar probability, but can still increase false alarms; a bound conditional on model inputs is not a calibrated probability guarantee. Original nominal and bounded separately fit/tune retained for context. Training/tune 90/90 independent sessions, test 480 fresh synthetic sessions; original training includes bounded-edge and hidden-gain stress, no new regimes in train. No target count/position supplied to inference. Radar is off-zero tensor energy classifier, NOT full tracker; room motion only, not occupancy, identity or geometry. Decision latency and missingness fixtures synthetic, not actual transport/clock measurements.

## Reproduce
```sh
node research/temporal-fusion/fractional-support-motion-audit.mjs > /tmp/fractional-support.json
cmp /tmp/fractional-support.json research/temporal-fusion/fractional-support-motion-audit-results.json
```
Two complete executions in V8 via Function with only final console output replaced by return; exact JSON equality. Independent Node CLI not run. Counts per run: 6528 observation + 3300 calibration tensors, 17025024 illustrative complex samples, 455048 counted checks, 90624 honest-bound tile containments, 6144 hidden-metadata failures, 288 paired positive fallback checks, 672 feature/ordering checks. No independent physical samples. Positive-only changed radar scores on 315 nominal vs 219 robust held-out windows.

| Method | TP/FP/FN | F1 | Brier |
|---|---:|---:|---:|
| radar | 181/67/123 | 0.655797 | 0.142885 |
| positive_nominal | 182/68/122 | 0.657040 | 0.143361 |
| positive_robust | 181/67/123 | 0.655797 | 0.143087 |
| nominal | 182/66/122 | 0.659420 | 0.142910 |
| nominal_full | 182/66/122 | 0.659420 | 0.142910 |
| bounded | 184/65/120 | 0.665461 | 0.144171 |
| bounded_full | 184/65/120 | 0.665461 | 0.144171 |

Paired session bootstrap (1000 draws, seed 2613099365; percentile interval descriptive only):
- nominal: Brier delta 0.000025 [-0.000629, 0.000681], 456 sessions.
- bounded: Brier delta 0.001286 [-0.001457, 0.004047], 456 sessions.
- positive_nominal: Brier delta 0.000476 [-0.000099, 0.001061], 456 sessions.
- positive_robust: Brier delta 0.000202 [-0.000220, 0.000617], 456 sessions.

No production promotion. Bounds only certify the stipulated power support model; actual ESP filter response, subcell availability, sample-index mapping, gain and timestamp uncertainty not verified. Weak and slow motion remain important limitations; no multi-target crossing/ghost metrics in this incremental classifier. Positive-only cannot reduce existing thresholded radar true positives but may add false positives. Do not equate ambiguous or absent SDR with absence of motion. Next: characterize nonuniform/unknown actual filter support and gain/source changes using hardware or a more diverse forward model; preserve radar default and integrate into tracker only with demonstrated held-out benefit. No raw private data, source identifiers, transmission, physical accuracy or throughput claims.

Hardware request: report actual filter/decimation configuration and sample-index coverage, measured group-delay uncertainty and whether contiguous guard subcells obtainable during UART+SDR; distinguish unknown filter timing from zero. Provide sanitized burst-edge aggregates, independent timing bounds and epoch/gain/gap/clip flags. A support-only model does not bound arbitrary complex filtering.
