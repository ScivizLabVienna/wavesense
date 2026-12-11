# Calibration-aware association: asynchronous candidate-level stress test

2026-12-11. Reviewed current main README, acquisition/calibration, research and experiment-log docs, temporal diagnostic, prior temporal branch README, async tensor tracking, velocity association, and reference overlap consensus source and notes. Main head 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Prior reference-overlap documentation a78a89693e4116556610ce4ecc27cd3e652ac2db. This diagnostic is standalone, not a replacement for the existing detector/tracker.

## Reproduce

From repository root (Node 22 or compatible):
```sh
node research/temporal-fusion/calibration-aware-association.mjs > /tmp/calibration-aware-association-results.json
diff -u research/temporal-fusion/calibration-aware-association-results.json /tmp/calibration-aware-association-results.json
```

Source commit daed4cf53bf5568340e26c77e1de26d9af41b453, result commit c5bd09dddcc20fb9a8b55b623058754281cd8dbe. Two identical V8 runs, plus an exact rerun of the fetched committed source (blob 504063ace4dfb51660af2a633e1b962cfb7b5a68) matched the result file. Local Node v22.16.0 exists but GitHub DNS resolution failed, so standalone Node CLI not independently run. 75,250 assertions per run (mostly repeated timestamp and covariance-diagonal checks, not 75,250 independent unit tests).

Vendor primary documentation rechecked 2026-12-11: https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode describes 20 Doppler bins × 16 range gates × 4-byte squared amplitudes, Doppler-major serialization and nominal 70 cm gates. Installed firmware, zero bin, velocity spacing, static suppression and timing still unverified. No new paper-based method claimed; this is a heuristic association ablation building on prior branch experiments.

## Design

80 fresh deterministic synthetic scenes (8 regimes × 10 seeds), 48 render epochs at 0.25 s per scene, 16,286 generated range-major tensors, 15,102 receiver observations with usable current or <=1.01 s cached reference estimate. Exact seeds and metrics in JSON. Five planar sensors and an assumed 0.2 m vertical offset; no beam/FOV attenuation beyond inverse range amplitude for target peaks, no extended scatterers, no coherent RF physics. Reference gates 2/5/8 with known stationary range and zero velocity; three- or unique-pair consensus inherits earlier rules, but peak extraction accepts window-boundary peaks if global neighbors exist, unlike the stricter prior reference experiment. Thus nearby scatterers may be misidentified as anchors. Signed synthetic residual noise, 0.7 m gates and assumed 0.2 m/s Doppler spacing. Reference availability and amplitudes are hypothetical.

The **position candidates are synthetic noisy proxies**, generated with 0.32 m independent xy noise, misses and spurious candidates; NOT inferred from the tensors. No truth ID, position, velocity, count or calibration error supplied to inference except through simulated observations. Receiver packets acquired 25–185 ms before the render epoch and independently dropped; all are assumed available by that epoch. No late-arrival reordering or device-clock error in this experiment. Tensor peaks extracted around each observed candidate range, using estimated range offset. Range ambiguity and shared peaks are possible; no joint association of individual radar returns. This isolates association rather than claiming end-to-end tracking performance.

All three methods use identical position candidates, identical scalar-axis CV Kalman filters, positional gate, maximum-cardinality minimum-cost assignment and confirmation/expiry. No velocity measurement update. Nominal uses corrected radial residual against predicted velocity at the acquisition epoch, normalized by nominal peak noise and track velocity variance, with cached reference <=1.01 s. Uncertainty adds heuristic common contamination floor 0.16 m/s, consensus spread, extra 0.12 m/s for two-reference agreement, reference age, motion lag and direction error terms; rejects references older than 0.26 s. Both use a capped average of radial residual costs, not independent log-likelihoods. No calibrated covariance or confidence claimed. Thresholds illustrative, frozen for these paired scenes; no independent physical validation. All receivers from a render epoch used together for association; this is asynchronous acquisition, not an event-by-event tracker. Position-only tracking does not depend on reference availability.

## Results

0.75 m xy maximum-cardinality matching. ID changes are gap-inclusive, not official MOT IDSW or IDF1. Fragmentations count reacquisition after a gap. Ghost coasts are unmatched predicted outputs, not proof of multipath.

| Metric | Position | Nominal Doppler | Uncertainty + freshness |
|---|---:|---:|---:|
| TP / FP / FN | 5817 / 1229 / 423 | 5810 / 1285 / 430 | 5813 / 1279 / 427 |
| Precision | 82.56% | 81.89% | 81.97% |
| Recall | 93.22% | 93.11% | 93.16% |
| F1 | 87.57% | 87.14% | 87.20% |
| Gap-inclusive ID changes | 235 | 285 | 263 |
| Fragmentations | 61 | 61 | 60 |
| Matched velocity RMSE (m/s) | .486 | .495 | .488 |
| Stationary matches /480 | 464 | 464 | 464 |
| Outage matches /240 | 53 | 52 | 52 |
| Ghost coasts | 773 | 802 | 798 |
| Radial uses with reference age >.26 s | 0 | 991 | 0 |

All methods produced 180 false tracks (track-frame outputs, not unique tracks) in the empty/clutter regime. Parallel-scene ID changes 48/56/45, crossing 31/40/39, two-anchor overlap 22/30/25, stale step 25/32/31 respectively. Use counts are radial candidate/track uses, not independent packets. Correlated errors, target/anchor overlap and mistaken peak identity remain possible even for fresh consensus. The uncertainty variant reduces identity changes relative to nominal but remains worse than position-only overall. Age and inflation are combined in one ablation, so their individual effects cannot be attributed. No claim of independent held-out generalization beyond fresh synthetic seeds; trajectories are fixed families with small variations, not held-out rooms or participants.

## Decision

Keep position-only tracking as default. Freshness-aware radial evidence may be exported as separate provenance, not an identity guarantee. Next isolate **return-to-candidate association ambiguity**: quantify same-receiver peak reuse and compare exclusive or abstaining peak-to-candidate assignment on overlapping range gates before modifying the actual asynchronous tensor detector. Evaluate explicit negative controls with targets of equal radial range but different velocity, stationary anchor collisions, and close crossing tracks. Then evaluate full detector and tracker against matched scenes. Real recordings are essential for uncertainty calibration. No SDR fusion, experimental RF transmission, physical measurements, measured throughput, trained model or real-world accuracy claim.
