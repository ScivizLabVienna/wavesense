# Occupied-session residual drift guard — 2026-12-11

**Decision: reject this guard for deployment.** The previous independently verified empty-session transfer gate remains a conditional candidate, and sparse pursuit + receiver consistency >=3 remains the reference detector. A residual energy threshold calibrated on empty data is not transferable to occupied data even after fitting the existing target dictionary.

## Reproduce

From repository root on research/radar-inversion:

```sh
node research/radar-inversion/occupied-drift-guard.mjs > /tmp/occupied-drift-guard.json
```

[Implementation](occupied-drift-guard.mjs), commit ca690e2599e58a22cf05e470d92ecf6d0cf50c5e, blob 4aaa3888f3d446f129be35ca713a0336f945c5d6. [Results](occupied-drift-guard-results.json), commit 9ada771cae8040d7bfb9bbccd5f159b83fd6362f. All four parent blob hashes recorded in JSON. Exact committed source was fetched and re-executed; the entire compact JSON reproduced identically. CLI emits all 1,152 method/tolerance rows; saved JSON keeps the two gated methods' rows and all aggregate metrics. Source uses explicit string markers, not enforced blob hashes. Initial wrapper evaluation failed twice due to slicing at a marker inside a string literal and replacing an export token inside a string literal; corrected before either commit. Both successful runs executed the JavaScript tool runtime; independent Node CLI execution not verified.

Read main README (head 0e0b8c44c825c907d722a314da9c2ce59f094e4b), docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, relevant HANDOVER.md sections and experiments/room10m.mjs, branch README, prior nuisance implementations and latest empty transfer audit (head bc86b44a061a85e434b163f3d2447cf67184d275).

## Method

After 48 fit frames, 76 reference frames and 4 independent empty transfer frames, use the existing transfer gate. At each subsequent occupied frame, run the unchanged unweighted, unprofiled pursuit and retrieve its signed residual, including all fitted atoms (not just emitted candidates). Compute orthogonal-to-calibration-subspace energy for each receiver, divide by its mean empty reference energy, and take the maximum across present receivers. Threshold is maximum of the same statistic over 76 empty reference frames, not a calibrated occupied null. Latch bypass after two successive complete frames exceed threshold; once latched, do not re-enable within session. A missing receiver disables profiling for that frame, resets streak, never clears a latch. The actual detector is the unchanged soft profile (f=.5) if both gates allow it, otherwise consistency >=3. Both detector outputs are computed for paired comparison; no speedup claimed. No target count, positions, drift flag or future sample in inference. The two-frame rule and global fallback are heuristic, not a sequential significance test. Reference scale and threshold use the same observations; no finite-sample error guarantee is claimed.

Historical context: E. S. Page, [Continuous Inspection Schemes](https://doi.org/10.1093/biomet/41.1-2.100), Biometrika 41(1–2), 100–115, June 1, 1954; publisher bibliographic record verified December 11, 2026, full article paywalled. The present two-consecutive-exceedance rule is not Page's CUSUM or a reproduction of that paper.

## Synthetic evaluation

Six scene seeds 26121801+180*regime_index+43*layout; two prior layout families, mixed, stationary and dropout. Each scene is paired across stable and delayed-shift conditions, four chronological occupied frames each, 48 occupied frames, 144 target instances (80 stationary), 7,680 empty receiver tensors (12*128*5), excluding final frames. Only receiver index 2 changes nuisance lobe shape beginning at occupied frame 2 (zero based); both conditions have identical preceding observations. In dropout regime a rotating receiver is absent; the guard always bypasses there. Conditions share seeds and are not independent layouts. Six direct assertions plus 96 fallback checks and 63 inherited assertions. No physical data.

| F1 at 1.25m / 0.75m | Stable | Delayed shift |
|---|---:|---:|
| Raw | 12.9/5.3 | 12.1/3.8 |
| Height column | 19.9/11.2 | 18.2/9.5 |
| Background (1.25m only) | 43.6 | 41.5 |
| Consistency >=3 | 75.5/50.3 | 75.2/49.7 |
| Empty gate + soft profile | 76.5/55.6 | 73.8/51.3 |
| Occupied guard + empty gate | 75.0/52.5 | 74.7/51.9 |

All 48 occupied frames exceed the empty maximum, including all stable and pre-shift frames. All eight complete-session runs latch before any planted drift (four stable and four delayed shift). Among them six had initially accepted the empty gate; the other two had already been rejected. Thus the apparent F1 recovery in shifted conditions is not successful detection of drift. In the stable condition, stationary matches at 0.75m fall from 30/40 with the empty gate to 27/40 with the new guard, and in the shifted condition from 27/40 to 25/40. Dropout bypass is a separate policy change, not evidence of drift detection. No claim of statistical significance.

## Next falsification

Calibrate a diagnostic on independent occupied sequences covering stationary and moving reflectors with different scattering strengths, not on empty residuals alone. Compare leave-one-receiver-out predictions (candidate generation excluding the receiver, not simply scoring an in-sample fit), target-model mismatch and residual energy across receivers; test whether the suspected receiver is localized before bypassing profiling. Include strong legitimate targets and delayed single-receiver changes, plus missing frames and unknown configurations. Any proposed gate must report false latches during clean occupied sessions and detection delay after actual change; do not retune on these same seeds. No automatic background learning from occupied data.

Vendor [HMMD wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) could not be retrieved this iteration; previous protocol audit remains the source for 16x20 squared-amplitude tensor and range-fast wire order. Actual firmware, gate spacing, timing, power scaling, mutual interference and throughput remain unmeasured. No SDR fusion or transmission, no private recordings, no physical accuracy or real-time claims.
