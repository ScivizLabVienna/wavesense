# Iteration 18 — overlapping stationary reference returns (2026-12-11)

## Reproduction

```sh
node research/temporal-fusion/reference-overlap-consensus.mjs > /tmp/reference-overlap-consensus-results.json
diff -u research/temporal-fusion/reference-overlap-consensus-results.json /tmp/reference-overlap-consensus-results.json
```

Source commit 759e0f0fee4af9a6d4d4aa25647c39d31dac67f5; results commit 150648d53a94e38ff01b758b88ed6b2d8d3c980c; source blob 0d7657db5ae2aea598429bb3ad23de632a27eb48; results blob d8bdfa6c6f92da6f11ad9de8ff69086d1c0d6a4a. Two direct JS executions and one execution of fetched committed source (console output replaced by return) matched exactly. 38886 assertions each. No independent Node CLI run in this iteration. Read main README, research/acquisition-calibration/experiment-log docs, main temporal diagnostic, branch README (prior progress excerpts), prior stationary-reference-calibration report/source and persistent-clock-tracking source excerpt. No tracker integration or changes outside this branch directory.

Primary sources rechecked 2026-12-11: [Waveshare HMMD Debug Mode](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode), 20 Doppler × 16 range × four-byte power words, Doppler-major wire order; nominal 70 cm gates. Installed firmware and Doppler mapping not measured. [Guo et al. DGRO](https://doi.org/10.3390/s24206559), Sensors 24(20), 6559, 2024-10-11, uses robust stationary-point selection for Doppler ego-motion estimation on angle-resolved 4D radar. Only robustness principle transfers; this is neither DGRO nor its experimental benchmark.

## Hypothesis and design

Can a third surveyed stationary reflector preserve fresh calibration when one anchor is contaminated by overlapping moving power? Reuse the prior log-parabolic center fitting and .14 m/.045 m/s agreement gates. Compare raw, existing dual fresh (first two), all-three pairwise unanimity, and three-anchor consensus (all three if unanimous, otherwise only a unique agreeing pair; reject two conflicting possible pairs or singleton). No temporal hold or future evidence. No tuning on this bank. Three reference bins 2,5,8; isolated probe gate 10–14. The probe is only a scalar radial fixture with known search gate, not a detected or associated person. Synthetic signed residual power, iid noise .025, assumed .7 m and .2 m/s bins, separable Gaussian peak widths .58/.78 bins, 0.25 s steps; true calibration drift never supplied to estimator. Offset and target velocities vary by receiver; no consistent 3D trajectory or beam model. 10 regimes × 12 seeds × 32 frames × 5 receivers, 19200 tensors. Half of trials have stationary probe, half direction-dependent .18 m/s magnitude. Affected frames 10–21 inclusive. Distractor is additive incoherent power (not anchor replacement), moving relative to the anchor in range, with .06–.54 m/s Doppler difference, amplitude .4/1/2.5 relative to nominal anchor amplitude 1. Two/all anchor overlap controls share the engineered distractor Doppler; not realistic geometric trajectories. Missing and weak reference tests, and range-dependent reference Doppler shift (±.025 m/s at anchors only; probe has common offset) included. Anchor peak power, availability and error not real hardware statistics. Third reflector may not physically fit the beam/range/clutter constraints; static energy availability unverified.

## Affected interval results

Each cell: available probe estimates / bad calibration estimates (absolute Doppler offset error > .045 m/s, including when no probe) / true motion positives / false motion positives. 720 receiver-frame opportunities per regime. Exact denominators, both unaffected and affected subsets, conditional RMSE, unavailable positive and negative counts, and seeds in JSON. Motion truth threshold .075 m/s radial; not human presence.

| Regime | Raw | Dual | All three | Consensus |
|---|---:|---:|---:|---:|
| clean | 720/541/264/232 | 720/0/258/1 | 720/0/257/1 | 720/0/257/1 |
| weakOverlap | 720/560/252/250 | 719/0/252/6 | 719/0/252/5 | 719/0/252/5 |
| equalOverlap | 720/541/264/248 | 101/0/40/0 | 70/0/28/0 | 657/0/237/3 |
| strongOverlap | 720/526/276/224 | 0/0/0/0 | 0/0/0/0 | 720/0/272/0 |
| twoOverlap | 719/563/263/241 | 537/538/184/340 | 0/0/0/0 | 537/538/184/340 |
| allOverlap | 719/527/275/225 | 654/437/204/87 | 648/436/202/82 | 664/444/206/83 |
| missingFirst | 718/523/262/237 | 0/0/0/0 | 0/0/0/0 | 717/0/259/1 |
| weakThird | 720/549/252/247 | 720/0/252/8 | 0/0/0/0 | 720/0/252/8 |
| rangeDependent | 720/539/264/256 | 718/0/248/7 | 171/0/54/0 | 176/0/56/0 |
| allMissing | 719/520/251/233 | 0/0/0/0 | 0/0/0/0 | 0/0/0/0 |

Availability and accuracy must be interpreted jointly. With equal overlap on one anchor, consensus retains 657 vs 101 dual probe estimates, at zero bad calibration estimates for both; with strong overlap, 720 vs zero. Conversely, shared strong contamination of two anchors gives 538 bad corrections (all 538 available calibration estimates) and 340 false motion estimates for both dual and consensus; unanimity abstains entirely. With all anchors contaminated, even unanimity produces 436 bad corrections out of 649. The unique-pair rule abstains when overlapping agreement pairs disagree with each other, explaining the severe availability loss for the range-dependent control. A majority is not independent evidence of correctness. These are isolated additive-power controls, not measured radar performance; no inference of person count, position, identity, or track performance. Raw uses zero correction and its bad-calibration count is against the same assumed offset. Bad calibration counts can include frames lacking probe estimates.

## Decision / next test

Do not deploy three-reference majority as guaranteed calibration. Treat fresh consensus and number of agreeing references as provenance, not a calibrated probability. Test physically surveyed, independently visible stationary anchors and a controlled moving reflector traversing each reference gate, with empty-room baseline and independent reference motion measurement; assess stable anchor availability, simultaneous contamination, saturation, clutter suppression and range-dependent drift. For next tracking increment propagate observed calibration residuals into per-receiver motion uncertainty and preserve position-only tracking when calibration is unavailable. Test asynchronous event updates and stale references separately with physically consistent trajectories, crossing, dropout, stationary and empty scenes; compare precision, recall and identity on independent scenes. No SDR transmission or physical claims; keep recordings private.
