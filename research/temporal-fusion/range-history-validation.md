# Iteration 15 — causal range-history corroboration (2026-12-11)

Reviewed current main README and handover (main 0e0b8c44c825c907d722a314da9c2ce59f094e4b), docs/research.md, acquisition-calibration.md, experiment-log.md, room10m and temporal diagnostic, previous branch README and slow-motion-validation source/notes. Prior head 21354830a66a373a3dcd2ce848e896600a32cae3. This is a separate diagnostic, not a change to the reference tracker.

## Reproduce

From repository root:
```sh
node research/temporal-fusion/range-history-validation.mjs > /tmp/range-history-validation-results.json
diff -u research/temporal-fusion/range-history-validation-results.json /tmp/range-history-validation-results.json
```

[Source](range-history-validation.mjs) and [full metrics and seeds](range-history-validation-results.json). Two executions in V8 before commit and one after fetching committed source reproduced exact JSON; 11075 assertions each. Source blob ee8056cbde183d28661ff5d2df3acf058ca122b7; results blob b8e70e813d0292218ae8bc81216c15ba1cf0dd45. Node CLI not independently run. Seed rule 3917317+10007*layout+101*replicate+37*modeIndex; 48 scenes, 12 frames each (576 total), 2880 generated tensors, eight masked. Fresh noise/trajectory seeds, same two nominal layouts and simplified signed residual forward model as iteration 14. Not independent physical data.

Primary context: Guo et al., [DGRO: Doppler Velocity and Gyroscope-Aided Radar Odometry](https://doi.org/10.3390/s24206559), Sensors 24(20), 6559, 2024-10-11, publisher full text rechecked 2026-12-11. Section 3 discusses combining Doppler-derived relative velocity with position-based registration. Their angle-resolved 4D point-cloud and IMU setting is materially different; only the general consistency principle is used, not their algorithm or performance. [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) was inaccessible this run; prior iteration records documented 20 Doppler × 16 range × four-byte power words, ~0.7 m gates. Actual installed protocol and Doppler mapping remain unverified.

## Method

Retain previous training-only range localization (one 0.7 m grid candidate at fixed 1.1 m height) and fine Doppler hypothesis, with fixed three training/two held receivers per scene. Sum each held tensor over Doppler to obtain signed range profiles. No future samples; freeze current training velocity. On trailing windows of 4 and 12 frames (0.75 s and 2.75 s spans), compare constant position versus constant-velocity paths ending at an unknown endpoint. Independently search the same 25 endpoints within +/-0.7 m per xy axis around the training candidate for both hypotheses. For every available held receiver/frame, profile out a nonnegative range-response amplitude by positive least squares. Sum noise-normalized SSE improvement over zero signal, using inherited range response and independent Gaussian bin noise; maximize separately over endpoints. Difference moving minus static >=18 and current training Doppler gate required for confirmation. Neither endpoint nor velocity is emitted as a refined track. Both held receivers must have present data and at least 75% of window samples. Missing data contributes nothing; missing/insufficient window is abstention. This gate checks data availability, not actual geometric information; visibility can differ by hypothesis, with zero gain when invisible, and a geometrically blind receiver may still be called available. Threshold and endpoint grid are illustrative, not calibrated statistical tests. Training does not see held tensors; held history is used for model selection and therefore is not independent validation of fitted endpoint or final predictive performance.

Fixed constant velocity cannot model accelerations, stop or crossing identity changes; past evidence may come from different scatterers. Range integration discards Doppler structure. Physical correlation, gain changes, leakage/truncation, multipath, range drift, timestamps, scene changes and amplitude variation can invalidate the assumed noise/response model. No SDR evidence used. Motion is not human presence.

## Paired eligible-frame results

Rows report true motion confirmations / eligible frames for single-target moving regimes, false positives / eligible frames for stationary offset regimes. Same eligible frame set within each window. Motion match radius 0.75 m xy. No claims of unconditional sensitivity from these subsets.

| Regime / window | Fine train | Held Doppler | Held range history |
|---|---:|---:|---:|
| 0.10 m/s / 0.75 s | 27/35 | 2/35 | 0/35 |
| 0.25 m/s / 0.75 s | 35/36 | 14/36 | 0/36 |
| Walk / 0.75 s | 26/36 | 21/36 | 18/36 |
| Independent offset false / 0.75 s | 10/36 | 0/36 | 0/36 |
| Coherent offset false / 0.75 s | 36/36 | 34/36 | 0/36 |
| 0.10 m/s / 2.75 s | 3/4 | 0/4 | 0/4 |
| 0.25 m/s / 2.75 s | 4/4 | 2/4 | 1/4 |
| Coherent offset false / 2.75 s | 4/4 | 3/4 | 0/4 |

Full-bank TP/FP/FN: fine train 239/94/157; held Doppler 148/53/248; held range short 36/7/360; held range long 9/3/387. Range gates have 347 and 40 eligible frames respectively; 12-frame windows are evaluated only at the last frame of each 12-frame scene, so long-window full-bank recall is structurally low and not a fair comparison of sensitivity. All stationary-matched range-gate false positives are zero on this bank; there are still seven/three unmatched positive predictions. Noiseless moving versus stationary fixed-point control gives score differences 145.389 and -144.473 for the long window; both controls have the same nominal Doppler velocity parameter but different range trajectories. An exact instantaneous zero-offset ambiguity test is inherited. No future window and missing-current-receiver abstention tested.

**Decision:** do not gate occupancy or deploy range-history motion confirmation. It rejected systematic zero-offset false motion but also almost all genuine slow motion. Retain separate motion-evidence provenance and explicitly distinguish uncorroborated Doppler from confirmed translation. Next run longer continuous bounded trajectories (multiple mature windows per scene), add range-offset drift and changing clutter, compare calibrated sub-bin range-displacement likelihood with a null allowing bounded drift, and report conditional sensitivity versus window duration and abstentions. In physical tests, measure zero-bin drift, range repeatability and cross-node timing using surveyed reflectors and controlled movement before interpreting this as a calibrated test. No physical measurements, identity improvement, live throughput, or calibrated probabilities claimed. Only temporal-fusion branch paths modified.
