# Iteration 6 — reference availability under bursty illumination
2026-12-10. Synthetic feature-level experiment; no physical SDR or radar measurements, no transmissions, no raw recordings.

## Starting point and primary sources
Read current main README, HANDOVER.md (SDR calibration priorities), research/acquisition-calibration/experiment-log docs and main SDR reference experiment at main 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Reviewed SDR branch README, prior spectral, power confounding and clock audits; compared branches (15 SDR commits ahead, two main handover commits behind before this increment). This implements the prior spectral audit's proposed reference-availability diagnostic; it is not the final physical feature interface.

Rechecked primary firmware sources at [pinned upstream revision](https://github.com/cyber-murmel/zsdr/commit/25f7c167bd8878c2453559e6fe7dffbefbfb4339):
- [osmosdr README](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst), blob f9f49badb9b813956564f1f9c8598629a0c79600: upstream documents continuous low-rate receive modes and index jumps from loss or retune. Upstream tests are not our own measurements.
- [Receive gain](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md), blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa: documents post-gain receiver floor and uncalibrated gain behavior; therefore the exact known floor used here is an optimistic synthetic assumption, not a feature available from the board.
- [Sample chain](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/samples/chain.md), blob d45180841bd218c47be58dcf627655768198665d: S3 capture/decimation paths and chip-specific I/Q sign conventions. No new paper-specific performance claim is made.

## Hypothesis and method
Joint occupancy is necessary for a conditional simultaneous band-power ratio, not sufficient for verifying a common source or usable motion proxy. Model each tile as S = F + G*S0*H*T_s*A + noise; R = F + G*R0*T_r*C*B + noise. A/B are binary band illumination indicators, H is target-dependent signal power factor, T_s/T_r source power factors, C reference contamination, G shared per-tile receiver gain, F post-gain floor. Only S,R, completeness and guard status enter extraction; latent values are used to generate and score fixtures. The model omits RF waveforms, spectral leakage, actual temporal alignment, multipath and gain-dependent floor. Each fixture represents a single receiver, not five synchronized devices.

Compare raw window-sum ratio in dB relative to nominal S0/R0 against median simultaneous per-tile ratio after known-floor subtraction. Require >=16 complete guard-passing tiles, S-F >= .08, R-F >= .012, >=8 jointly active tiles and Jaccard overlap joint/(signal+reference-joint) >= .7. Return explicit reason and null ratio for failure. Even a passing result is called conditional_ratio, not verified source identity or motion evidence. Completeness and guard are abstract inputs; the preceding spectral extraction must supply them, and no integration with that FFT is implemented yet. Do not feed a missing ratio to fusion as zero. Thresholds arbitrary, not calibrated. Strong fading may itself make signal unobservable, so the accepted sample set is biased.

## Reproduce
From repository root:
```sh
node research/sdr-sensing/burst-reference-availability.mjs
```
Exact experiment function executed in a JS runtime before committing; the Node CLI wrapper was not independently run. Seed 6121017; 200 windows x 64 tiles for each of nine scenarios (1,800 windows, 115,200 tiles), alternating 100 unchanged and 100 attenuated windows per scenario. 12 assertions passed. Each condition has separate deterministic draws, methods paired on each fixture. Nominal S0=1,R0=.1,F=.002; independent uniform additive noise +/- .0005, gain uniform in dB +/-3, 6% independent tile loss (selective-loss case loses 80% of illuminated tiles). Matched bursts are Bernoulli .3 per tile with perfectly simultaneous signal/reference support; independent and disjoint cases intentionally break it. Attenuation -3 dB except deep fade -17 dB. Cochannel proxy doubles reference power; relative source-power mismatch boosts signal 3 dB. The guard always passes in the generated fixtures; guard failure tested separately. The absolute 2 dB diagnostic change threshold is not a motion detector; a positive change may be interference. Results in [burst-reference-availability-results.json](burst-reference-availability-results.json).

| Scenario | Raw accepted /200 | Paired accepted /200 | Paired accepted median absolute error (dB) | Paired unchanged windows flagged >=2 dB (out of 100 total) | Paired attenuated windows unavailable (out of 100) |
|---|---:|---:|---:|---:|---:|
| Continuous | 200 | 200 | .0017 | 0 | 0 |
| Matched bursts | 200 | 199 | .0034 | 0 | 0 |
| Independent bursts | 200 | 0 | N/A | 0 (all unavailable) | 100 |
| Disjoint bursts | 200 | 0 | N/A | 0 (all unavailable) | 100 |
| Reference absent | 200 | 0 | N/A | 0 (all unavailable) | 100 |
| Cochannel proxy | 200 | 200 | 3.0102 | 100 | 0 |
| Relative source-power mismatch | 200 | 199 | 3.0004 | 100 | 1 |
| Deep fade | 200 | 100 | .0026 | 0 | 100 |
| Selective illuminated-tile loss | 200 | 9 | .0040 | 0 | 93 |

Raw sums falsely flag 15/100 independent-burst, 17/100 disjoint-burst and 100/100 reference-absent unchanged windows. The paired method abstains for every such window, not a demonstration of improved motion specificity at equal coverage. In matched bursts the improvement from .214 to .0034 dB median absolute error is expected under the exact-floor and common-gain model, not an estimate of real SDR accuracy. Both contamination cases defeat occupancy gating; source-power mismatch cancels true -3 dB attenuation, yielding no flagged active window. Algebraic ambiguity assertion constructs identical observed powers for a target factor of .5 and a source factor of .5. The deep-fade case accepts every unchanged window but rejects every attenuated window; its excellent conditional error is misleading without coverage stratified by target condition. Selective capture loss is another nonrandom selection bias. These effects motivate retaining absolute band powers, availability reasons and sample coverage, not just a scalar ratio.

## Physical handoff and decision
1. Keep fusion disabled. Use the conditional ratio only as an optional diagnostic; record per-band detection/overlap, complete tiles, gap and guard failure counts, floor/gain calibration IDs and explicit abstention status. Source identity and reference validity need independent verification.
2. On the hardware agent's receive-only permitted bench setup, compare a characterized reference monitor with simultaneous receiver observations. Test empty-room source on/off/duty changes, independent and overlapping emitters, gain/floor shifts, and independently verified controlled attenuation. Use independent held-out sessions, including deep fades and selective loss. Do not transmit using experimental firmware or record communications payloads.
3. Evaluate false-change rates **and** coverage versus independently measured attenuation/source state, including unconditional missed observations. A low accepted-only error does not establish accuracy when strong changes are rejected. Only use a feature for localization or tracking after actual repeatability and paired radar-only versus radar+SDR held-out improvement.
4. Next: quantify conditional ratio sensitivity to floor calibration error and compare censored observations against explicit unavailability under receiver gain/floor drift, or implement an end-to-end feature validity/replay contract if the hardware agent has provided measured, sanitized metadata. Do not assume bistatic range, coherent nodes or known waveform.

No main or other tracks edited. No measured latency, acquisition or live throughput.
