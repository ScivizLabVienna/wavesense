# Reflector calibration transfer under view-dependent scattering — iteration 7, 2026-12-10

Synthetic only. A calibration-only multiplicative receiver response does not reliably transfer from isolated point reflectors to extended targets under forward-model mismatch. It modestly improves some output-gate detection counts but worsens full held-out tensor prediction in the mismatched cases. Do not deploy the angular gain correction or the strict held-out gate as defaults.

## Reproduce

From repository root:

```sh
node research/radar-inversion/reflector-transfer.mjs > /tmp/reflector-transfer.json
```

[Code](reflector-transfer.mjs), [results including per-fold residuals, calibration gains/counts and detection metrics](reflector-transfer-results.json). Derived from heldout-receiver.mjs blob 9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6. Current main README, research plan, acquisition-calibration contract, experiment log, room simulator, branch README and independent receiver audit reviewed. Executed core JS twice, second time using exact fetched committed code (blob d80a41fff215a0f6607f99055c283d4229e18049), replacing final console output with return. Results identical to committed JSON blob 4367d795fc1345375e3f58dd62ac75adc1fd7448. Six inherited explicit algebra assertions and held-out live-data perturbation, residual/energy telescoping, paired-energy, coverage and count invariants passed. Node CLI not independently run: container has Node v22.16.0 but cannot resolve github.com to retrieve source; no runtime benchmark.

Primary source: Toledo et al., *Absolute calibration method for frequency-modulated continuous wave (FMCW) cloud radars based on corner reflectors*, Atmospheric Measurement Techniques 13, 6853–6875, published 16 Dec 2020, https://doi.org/10.5194/amt-13-6853-2020 . Publisher HTML abstract and methodology accessible 2026-12-10: reference alignment, compression, clutter, IF response, temperature and reference target characterization contribute to uncertainty. W-band cloud radar setup and absolute radiometric method are not comparable to our low-cost 24 GHz module or its debug powers. Our code is an original synthetic diagnostic, not their algorithm or reproduction. No transfer of reported calibration accuracy. Actual vendor protocol remains conditional on branch README's documented 16 range × 20 Doppler power values, 0.7 m gate spacing; the vendor URL https://www.waveshare.com/wiki/HMMD_mmWave_Sensor was inaccessible this run. No new firmware verification.

## Design

Fresh seeds 271193+191*regime_index+53*replicate; two independently seeded scenes per each of empty, changed-empty, mixed, stationary, changed clutter and dropout (12 scenes), two inherited sensor layouts, one frame per condition. Three paired conditions: nominal, shifted noise plus the existing pose/beam/range/Doppler/PSF mismatch, and that same mismatch plus an intentionally simplified direction-dependent target amplitude multiplier 0.2+1.6*cos²(view azimuth minus synthetic target heading). This aspect factor is an arbitrary stress test, not a measured human RCS model; heading is used only in simulation. Ghost surrogate retains its original strength. Totals 36 frames, 72 truth instances (36 stationary), 174 held-out receiver folds. Fold training sets overlap. Target count/positions not used in live inference.

For every scene/condition, generate independent synthetic stationary unit-strength point reflector sweeps: range 3/5/7/9 m, azimuth relative to boresight ±5/15/25/35/45/55 degrees at height 1.1 m; discard positions outside room and near-zero nominal template norm. Draw a separate calibration RNG (seed XOR 0x52384f91), average-equivalent signed Gaussian noise for four observations, no clutter or multipath in calibration fixture. This is intentionally more favorable than actual room sweeps. Actual simulator response enters only calibration observation generation, never a live fit. Fit scalar c/n per receiver from aggregate dot(nominal,observed) / sum squared nominal template norm; optionally split into three absolute azimuth bins of width 20 degrees. Clamp to [0.1,3], fallback to scalar when fewer than four positions or insufficient energy. 6,408 eligible receiver-position fixtures counted over scene/condition runs; not independent hardware measurements. 72/540 angular bins had fewer than four positions; no calibration range/height or target orientation extrapolation guarantee.

Keep all nominal full and fold candidate fits fixed. For each atom and held-out receiver i, predict with gain ratio g_i / (sum_train n_j*g_j / sum_train n_j), where g is the fitted calibration multiplier and n_j is nominal template squared norm at the atom location and velocity. This compensates the common amplitude already fitted on training receivers; exact only for an isolated correctly located point with truly multiplicative response. No new fit to held-out live tensor. It is not a calibrated-dictionary pursuit, a learned scattering model or a geometry correction. Apply identical inherited held-out gate: fold candidate within .75 m of full-input candidate, >=2 eligible folds, >=60% supporting folds with signed residual reduction >=4 in nominal .05² units. All thresholds inherited or diagnostic, not probabilities. Only the fold prediction is independent of its held-out live tensor, not the full-input output gate.

## Results

Summed full held-out signed-residual squared energy, lower is better (same initial energy and same fitted atoms across methods):

| Condition | Before prediction | Nominal | Scalar correction | Angular correction |
|---|---:|---:|---:|---:|
| Nominal | 203.198 | 166.327 | 165.598 | 165.602 |
| Noise/geometry mismatch | 446.303 | 393.335 | 412.860 | 482.061 |
| Mismatch + target aspect | 434.573 | 489.829 | 512.084 | 580.915 |

Angular correction improves only 21/58 folds relative to uncorrected prediction under noise/geometry mismatch and 12/58 under aspect mismatch. It increases summed final residual energy 22.6% and 18.6% respectively relative to uncorrected prediction; even uncorrected prediction worsens energy relative to no prediction under aspect mismatch. Energy is naturally dominated by strong returns and clutter, not a localization metric. No uncertainty intervals or statistical significance claims.

| Method | Nominal TP/FP/FN (F1) | Mismatch TP/FP/FN (F1) | Aspect TP/FP/FN (F1) |
|---|---|---|---|
| Raw | 9/81/15 (15.8%) | 8/88/16 (13.3%) | 1/95/23 (1.7%) |
| Height column, notch | 8/7/16 (41.0%) | 12/57/12 (25.8%) | 9/59/15 (19.6%) |
| Background column | 19/21/5 (59.4%) | 17/45/7 (39.5%) | 17/41/7 (41.5%) |
| Pursuit | 24/3/0 (94.1%) | 24/16/0 (75.0%) | 17/27/7 (50.0%) |
| Conditional consistency >=3 | 22/1/2 (93.6%) | 22/5/2 (86.3%) | 15/13/9 (57.7%) |
| Uncorrected fold gate | 16/0/8 (80.0%) | 14/0/10 (73.7%) | 6/0/18 (40.0%) |
| Scalar fold gate | 16/0/8 (80.0%) | 16/0/8 (80.0%) | 5/0/19 (34.5%) |
| Angular fold gate | 16/0/8 (80.0%) | 15/0/9 (76.9%) | 5/0/19 (34.5%) |

Matching tolerance 1.25 m. At .75 m, uncorrected/scalar/angular fold F1 is 75.0/75.0/75.0% nominal, 68.4/75.0/76.9% mismatch and 40.0/34.5/34.5% aspect mismatch. The aspect regime's strict fold gate matches only 2/12 stationary targets (8/12 for unfiltered pursuit) and 1/6 dropout targets (3/6 for pursuit). These are small, paired synthetic counts. The modest gate F1 improvements under mismatch are not evidence of improved full measurement prediction. No false detections for strict gate at 1.25 m in this fixture do not imply real specificity. Do not compare directly with previous iteration's different seeds/frame counts.

## Physical falsification and next step

1. Hardware agent: measure separate empty-room and calibrated reflector sweeps with known positions, orientation, range and repeated sessions. A reflector has its own aspect dependence; characterize it, avoid compression, record settings and temperature and capture full debug tensors. Compare bin-integrated response (center, width, gain, background) rather than folding range/Doppler/PSF mismatch into a gain alone. Test known-reflector held-out locations and orientations before testing extended objects.
2. Fit calibration solely on training sweeps. Compare scalar, regularized angular/range response and empirical PSF on held-out reflector sessions; require actual predictive residual improvement and reasonable uncertainty. No gain extrapolation without support flags. Then evaluate transfer to independent stationary/moving extended targets, changed furniture, two sensor layouts and dropout. Keep full-tensor error, matched localization, false positives and recall separate; no held-out live amplitude fitting.
3. Next synthetic increment: compare common-amplitude prediction against a bounded per-view random-effect amplitude model with explicit predictive intervals, using independent calibration, target-class transfer stress, and full held-out log score or interval coverage as well as detection. Test genuine calibrated-dictionary refitting separately; current post-hoc correction is confounded by atom selection/PSF mismatch. Neither a flexible interval nor a small residual proves geometry. Do not suppress low-support targets as default; preserve ambiguity and pass diagnostics to temporal fusion.

No physical measurements, SDR fusion, experimental transmission, raw recordings, personal data or live throughput claims. Only radar-inversion branch modified.
