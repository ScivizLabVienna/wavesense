# Iteration 13 — causal motion-supported scattering labels (2026-12-10)

Previous track head 55e6f7c5e3389f0402020fc14e53ae7f7440df53; main head 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Reviewed main README, acquisition/calibration, research and experiment-log docs, room10m and temporal-diagnostic, previous track README, extended-template source/documentation and earlier background pursuit results. Source derived from extended-template-count.mjs blob ef8d1b829b60335357f40745eb246e0bb58bb063. New source blob a16363c7125004661066065f9869b6a8a072033c, results blob ccb0c0a29e221d35139837c414dda31e510d5c65.

Reproduce from repository root:
```sh
node research/temporal-fusion/motion-evidence-confirmation.mjs > /tmp/motion-evidence-confirmation-results.json
diff -u research/temporal-fusion/motion-evidence-confirmation-results.json /tmp/motion-evidence-confirmation-results.json
```
Two V8 runs before commit and one exact committed-source replay agreed byte-for-byte; 585 assertions per run. Node CLI not independently run.

Primary reference: Eltrass and Khalil, [Automotive radar system for multiple-vehicle detection and tracking in urban environments](https://doi.org/10.1049/iet-its.2017.0370), IET ITS, first published 2018-05-18. Publisher full text checked 2026-12-10. Their composite M/N track-confirmation rules are evaluated on simulated automotive radar observations; experimental validation explicitly left for future work. Our two-of-three rule confirms a motion-evidence label, not a human track; it is not their algorithm or replication. [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) rechecked: 20 Doppler × 16 range × four-byte power, Doppler-major serialization, nominal 70 cm gate, default 115200 baud. This module is a related documented device, not verified firmware identity or velocity mapping for our hardware. Simulator continues using range-major internal array and assumed 0.2 m/s Doppler spacing.

## Method and controls

Use prior point-template positive-amplitude two-atom restricted search, no xy suppression, training-only count selection. For each selected candidate, subtract other fitted atoms, compare moving versus stationary atom at identical candidate position, profiling nonnegative amplitude independently per receiver. Require gain difference >=9 sigma² on at least two training receivers. This is a heuristic, not a calibrated likelihood-ratio significance level (selection and correlated errors matter). Four receivers used in each fit; rotating fifth omitted. No independent predictive evaluation here. Nearest xy association (1.15 m gate), one-to-one; no extrapolated outputs. Recent motion label requires two votes in last three frame indices; historical label remains until association expiry. Missing frames contribute no votes. These thresholds were chosen as illustrative controls, not optimized. No truth, class, future observations or oracle count enters inference.

24 scenes (12 regimes × two layouts), eight ticks per scene at 0.25 s; 960 generated tensors, 20 masked by two complete-loss ticks in each dropout scene. Exact seeds in JSON; person/object pairs intentionally reuse seed, scatterer geometry, velocity and generator, so 24 rows are not 24 independent scenes. There are 20 unique seed/layout combinations. Synthetic stationary and moving object controls are observationally identical by construction to corresponding stationary and moving person controls; per-frame tensor sums and complete association/label signatures match exactly in the executable checks. This is an identifiability counterexample under the additive model, not a claim that physical human and object radar distributions are always identical. Point dictionary omits slow nonzero velocities (test 0.25 m/s); this is an intentional stress case and limits the conclusion.

## Results (human-labelled target scoring, 0.75 m 3D tolerance)

| Policy | TP/FP/FN | Precision | Recall | F1 | Stationary matched /26 | Crossing matched /64 |
|---|---:|---:|---:|---:|---:|---:|
| All scatterers | 176/123/16 | 58.86% | 91.67% | 71.69% | 26 | 61 |
| Instant motion | 134/55/58 | 70.90% | 69.79% | 70.34% | 0 | 61 |
| Recent motion | 113/39/79 | 74.34% | 58.85% | 65.70% | 2 | 53 |
| Historical motion | 121/44/71 | 73.33% | 63.02% | 67.79% | 10 | 53 |

All motion policies reject 16/16 stationary changed-clutter frames, but also all 16 initially stationary person instances and all 16 slow-person instances. Historical motion retains 8/10 post-stop instances. The moving object controls produce 27, 22 and 22 false outputs respectively under instant/recent/historical labels; exactly the same outputs as the corresponding moving person controls. All policies miss all eight target instances in complete dropout by design (no coasting). Baseline produces 70 empty-frame false detections; instant/recent/historical produce 27/22/22. Human labels in this deliberately adversarial bank are only evaluation labels; these metrics are not a population estimate or a person classifier benchmark. No full Kalman/identity metrics evaluated in this increment.

**Decision:** retain scattering candidates and attach motion support as optional separate provenance. Do not filter occupancy or assert person identity on the basis of motion confirmation. Motion history can survive a stop but cannot resolve semantic ambiguity, and nearest-neighbor identity transfer can contaminate history at a crossing. Next test motion evidence using a calibrated slow-velocity dictionary and receiver-disjoint validation, with explicit mismatch and moving clutter controls; evaluate separately from person counting and preserve stationary evidence. Physical falsification: consented local recordings of stationary/slow/moving persons, moved furniture, fan or moving object, empty-room change, independently surveyed sensor poses and calibrated bin response. Compare per-class motion scores and false positives on held-out sessions, including outages. No raw recordings, SDR transmission or hardware observations in this increment. No throughput or classification capability claimed.
