# Shift-marginalized contamination — 2026-12-10

Synthetic only. Main README, acquisition/calibration, experiment log, research plan, room and placement experiments, radar track README and previous block audit, results and implementation inspected. Main head at start: 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Track parent: 19620c4aff1b9eb981996755814ed9442c00ddb9.

## Reproduction
```sh
node research/radar-inversion/shifted-contamination.mjs --fixture-only
node research/radar-inversion/shifted-contamination.mjs > /tmp/shifted-contamination.json
```
[Code](shifted-contamination.mjs), [results](shifted-contamination-results.json). The script loads the preceding block-contamination.mjs (blob ab99a2d914b5782f6d2e9c0144d7672b6015cddf); source markers checked, prior mean and detector untouched. Use the source commit af1f8d51d85adb7fcf78a2764966b52d08408f15 for reproducibility. The results file adds source commit and parent blob metadata to the script output. The fixture and 28 assertions executed twice identically in JS; the full scene suite ran once from the fetched committed source (Node import/CLI replaced by supplying the same parent text and returning the result). CLI execution not independently tested. Counts exclude inherited scene assertions and per-fold parity checks.

## Model
For a tile size B, use a uniform latent offset (r,d) in {0,...,B-1}², cropping edge tiles without wrapping. Sum the normalized partition densities, not their NLLs, and subtract log(B²) in log space. Each partition has the previous Bernoulli shared variance state and conditional independent centered Gaussian residuals. The multiscale model assigns equal prior mass to independent bins, shifted 2×2, shifted 4×4, and a whole-frame state. The offset is marginalized, not selected on the observed test residual. All components share the same single-bin marginal and therefore the same nominal 95% marginal interval width and coverage. Tested numerical normalization and marginal equality by integrating a two-bin density, as well as Gaussian limits, sign symmetry, singleton/extreme values, partition coverage, and equality of old and new fixed-partition scores for all held-out folds. This models correlations of residual magnitude, not RF phase or signed covariance.

Methodological reference: Gneiting & Raftery, *Strictly Proper Scoring Rules, Prediction, and Estimation*, JASA 102(477), March 2007, [DOI](https://doi.org/10.1198/016214506000001437), [author report](https://stat.uw.edu/research/tech-reports/strictly-proper-scoring-rules-prediction-and-estimation-revised), verified 2026-12-10. Joint log score is the criterion; the proposed mixture is not their radar method. [Waveshare vendor wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) was accessible and explicitly specifies 20 Doppler × 16 range × 4-byte squared amplitudes, transmitted range gates first within each Doppler index. This confirms documentation only, not the actual boards' firmware, axes or physical calibration.

## Controlled fixture
Seed 1804517, 7 regimes × 200 tensors × 320 bins = 448,000 generated residual observations. Fixed p=.15, broad SD multiplier 4. NLL per bin (lower is better).
| Generator | Independent | Fixed 2×2 | Shifted 2×2 | Shifted 4×4 | Multiscale |
|---|---:|---:|---:|---:|---:|
| Independent | 1.795 | 1.886 | 1.867 | 1.997 | 1.799 |
| Aligned 2×2 | 1.794 | 1.713 | 1.717 | 1.851 | 1.722 |
| Offset 2×2 | 1.800 | 1.895 | 1.734 | 1.876 | 1.738 |
| Random 2×2 offset | 1.800 | 1.822 | 1.732 | 1.870 | 1.736 |
| Random 4×4 offset | 1.798 | 1.771 | 1.727 | 1.667 | 1.671 |
| Locally inconsistent offsets | 1.802 | 1.807 | 1.792 | 1.899 | 1.792 |
| Whole frame | 1.724 | 1.656 | 1.657 | 1.603 | 1.583 |

Fixed whole-frame model achieves 1.578 in the last regime. The global latent shift fails to represent locally inconsistent offsets: multiscale beats iid in only 121/200 tensors. For iid observations, the multiscale model pays a small but consistent penalty, and the shifted-only models pay substantially more. The planted tile generators are sanity tests, not evidence that radar errors actually follow this process.

## Fresh multi-target scene check
Seed 1905029+271*regime_index+89*layout, regimes empty_drift/mixed/dropout, three conditions, two layouts, 18 scene frames, 36 target instances, 84 receiver-held-out folds (26,880 bins). Folds within a frame are correlated. Independent of previous seeds but same simulator family. The withheld receiver's calibration data remain allowed; no withheld live tensor enters the fitted mean. No injected block state. NLL per bin at p=.05:
| Condition | Independent | Fixed 4×4 | Shifted 4×4 | Multiscale |
|---|---:|---:|---:|---:|
| Nominal | -1.500 | -1.513 | -1.525 | -1.526 |
| Noise/geometry shift | -.640 | -.770 | -.777 | -.834 |
| Aspect shift | -.632 | -.766 | -.775 | -.832 |

Coverage across conditions is unchanged at 96.92/87.38/87.34% for every model at p=.05. p=.15 improves adverse coverage to 94.13/94.04% while widening mean intervals by roughly 61%, and slightly worsens multiscale NLL in all three conditions. Do not select p from these held-out scores. The multiscale score benefits from varying global correlation scale but does not repair undercoverage. No inference change or claimed localization improvement.

Detector reference F1 at 1.25 m (only 12 target instances per condition):
| Condition | Raw | Height column | Background column | Pursuit | Consistency >=3 |
|---|---:|---:|---:|---:|---:|
| Nominal | 23.3% | 18.2% | 46.7% | 78.6% | 84.6% |
| Noise shift | 3.3% | 24.5% | 38.1% | 57.1% | 59.3% |
| Aspect shift | 6.7% | 20.4% | 22.9% | 45.7% | 57.1% |

Consistency loses two true targets under each adverse condition versus pursuit and removes six/twelve false positives respectively. These lower F1 scores than the previous suite show scene dependence, not regression from the scoring change. Keep the existing detector as a reference, not a validated production algorithm.

## Next gate
Measure empirical signed and squared residual autocorrelation in independent empty-room and surveyed-reflector sessions, single vs simultaneous radar operation. Estimate correlation length, local stationarity and contamination probability only on training sessions. Predeclare held-out joint log score, marginal coverage and width, cluster exceedance calibration and detection metrics. If local variation dominates, test a normalized local latent-state model with spatially variable correlation rather than a global offset. Reject if it cannot outperform iid under independent held-out sessions. No real data, SDR fusion, experimental transmissions, physical throughput, geometry resolution, or calibrated probabilities claimed. Keep captures private.
