# Held-out view uncertainty — iteration 8, 2026-12-10

Synthetic only. This experiment evaluates a predictive distribution for the independent radar tensor, not a spatial posterior, a probability of person occupancy or a new detector. It follows the negative reflector-transfer result: keep the original nominal mean, ask whether uncertainty around it improves independent prediction without rewarding arbitrary widening.

## Reproduce

From repository root:

```sh
node research/radar-inversion/view-uncertainty.mjs > /tmp/view-uncertainty.json
```

[Source](view-uncertainty.mjs), [results](view-uncertainty-results.json). Derived from reflector-transfer.mjs blob d80a41fff215a0f6607f99055c283d4229e18049. Read main README, research/acquisition-calibration/experiment-log docs, main room simulator, room results and observability experiment, branch README and preceding reflector-transfer audit and source. Executed the identical core JS twice before committing (replaced only final console output with return); exact JSON equality. Twelve explicit algebra assertions (six new), inherited residual, count and held-out-input perturbation assertions, new mean-reconstruction and equal-marginal checks all passed. Node CLI not independently run: git ls-remote in container failed DNS resolution for github.com. No measured execution time claimed.

Source: Gneiting and Raftery, *Strictly Proper Scoring Rules, Prediction, and Estimation*, JASA 102(477), March 2007, DOI [10.1198/016214506000001437](https://doi.org/10.1198/016214506000001437), [publisher](https://doi.org/10/c6758w), [authors' university technical report](https://stat.uw.edu/research/tech-reports/strictly-proper-scoring-rules-prediction-and-estimation). Verified bibliographic information and abstract 2026-12-10. The logarithmic score motivates evaluating sharpness and calibration together; not a radar-specific validation or reproduction. Vendor [HMMD wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) remained inaccessible; documented 16 x 20 range-Doppler power values and 0.7 m gates remain provisional for actual firmware, with velocity bin mapping and raw scaling unmeasured.

## Design

Fresh seeds 391193 + 191*regime_index + 53*replicate; same six regimes, two layouts, three nominal/noise+geometry shift/aspect shift conditions as previous reflector-transfer diagnostic. 36 frames, 72 target instances, 36 stationary, 174 genuine independent receiver folds, each with 320 bins. Calibration noise uses 12 empty-room repeats, pooled within-bin sample variance per receiver multiplied by (1+1/12) to account for uncertainty of background mean; SD floor .02 in synthetic power units. This does not model bin correlations, clipped-noise bias or changed clutter. As before, live noise and pose/beam/PSF shifts are illustrative and confounded, not measured tolerances. No oracle target positions/count in inference. Fit atoms using only remaining receivers, no held-out live data used for candidate selection, mean or covariance. All five uncertainty variants share the same nominal held-out tensor mean and candidate fit.

For predicted contribution vectors a_j (already including fitted amplitude) and residual e = observed - background - sum_j a_j, compare:
- fixed independent noise SD .05;
- calibration-only independent noise;
- calibration noise plus diagonal variance CV^2 sum_j a_j^2 (CV=.5);
- calibration noise plus low-rank within-view covariance C = sigma^2 I + CV^2 sum_j a_j a_j^T (CV=.5 or 1). The latter represents an independent Gaussian scalar fluctuation of each atom's contribution at this receiver, with common fluctuation across its bins. CV values are fixed diagnostic choices, not learned or measured. Gaussian perturbations can yield negative implied target strength; at CV=1 the probability of negative multiplier is approximately 16%, so this is not a physically admissible power model. Signed background residuals can be negative, but that does not make negative target power physical.

Evaluate the full joint Gaussian negative log density (NLL) using the matrix determinant lemma and Woodbury identity with small Gram Cholesky; normalize sums by number of evaluated bins. Lower NLL is better, negative scores valid for continuous density. Unit tests include explicit 2x2 covariance, diagonal, identical marginals, CV=0, empty columns and duplicate overlapping columns. Also report marginal 95% normal interval coverage and mean width for all bins and predicted-active bins (mean >= .05; defined using training-only prediction, not truth). Active-bin coverage says nothing about missed returns outside predicted support; all-bin results address that only partially. Folds share observations/training sets, bins and scenes are dependent; no significance or independent-sample confidence intervals claimed.

## Results

| Condition | Fixed iid | Calibrated iid | Diagonal CV=.5 | Joint CV=.5 | Joint CV=1 |
|---|---:|---:|---:|---:|---:|
| Nominal NLL/bin | -0.346 | -0.108 | **-1.062** | -0.689 | -0.700 |
| Noise/geometry shift | 1.508 | 1.424 | **0.370** | 0.538 | 0.535 |
| Aspect shift | 4.463 | 2.740 | **0.359** | 0.558 | 0.550 |

| Condition | Calibrated iid active-bin coverage | Joint CV=1 active-bin coverage | Joint CV=1 all-bin coverage | Active interval width iid -> joint |
|---|---:|---:|---:|---:|
| Nominal (865 active) | 43.1% | 94.1% | 94.2% | .180 -> 1.019 |
| Noise/geometry shift (1078 active) | 51.3% | 91.2% | 81.7% | .311 -> 1.206 |
| Aspect shift (1099 active) | 46.6% | 90.4% | 81.7% | .320 -> 1.377 |

174*320 = 55,680 held-out bin observations across conditions; each of five scoring models evaluates the same bins. Marginal coverage target 95%, not a simultaneous-tensor coverage claim. The wider joint CV=1 model still undercovers all bins under shifts, and the simpler diagonal model has the best observed joint NLL in every condition. At CV=.5 the diagonal and joint models have exactly equal marginal coverage and width; the joint score distinguishes their incompatible correlation assumptions. The result suggests that a shared amplitude random effect alone cannot describe this simulator's displaced/broadened kernels, unpredicted scattering and noise changes. It does not show real bins are independent. Calibrated noise alone actually worsens nominal NLL relative to fixed noise because empty-only noise omits model error.

Inherited detectors re-evaluated on the same fresh scenes (F1 at 1.25 m, 24 truth instances per condition):

| Method | Nominal | Noise/geometry shift | Aspect shift |
|---|---:|---:|---:|
| Raw 3D maxima | 15.0% | 13.3% | 5.0% |
| Height-column notch | 24.4% | 28.0% | 24.7% |
| Background column | 44.8% | 44.4% | 41.0% |
| Sparse pursuit | 86.8% | 75.4% | 63.5% |
| Conditional consistency >=3 | 92.0% | 86.8% | 77.6% |

Uncertainty is evaluated after fitting and does not change any detections. No point-localization improvement claimed. The code retains earlier reflector diagnostic and gate evaluations as regression outputs; do not infer performance improvement from changes in scene seed between iterations.

## Decision and physical falsification

Do not deploy the random-amplitude covariance as a default and do not treat marginal coverage as calibrated geometry confidence. Keep independent predictive checks offline. The diagonal model is a useful diagnostic reference, not a physical covariance model.

Hardware agent: collect repeated empty-room and known-reflector captures in independent sessions with fixed settings and recorded environmental changes. Fit range/Doppler PSF centers, widths and amplitude on training sweeps; estimate residual covariance from separate validation sweeps (including bins outside predicted support). Compare fixed noise, calibration-only noise, diagonal and structured amplitude/PSF uncertainty on held-out reflector sessions, then on independent extended stationary/moving targets and changed clutter. Require joint log score improvements and credible interval coverage with widths, separate from detection recall and precision. Quantify per-session uncertainty rather than bin-count confidence. Do not fit any parameters using the held-out live tensor.

Next: distinguish range/Doppler displacement uncertainty from amplitude uncertainty using derivatives of calibrated kernels and correlated low-rank terms; test off-support residuals and shape uncertainty with fresh held-out scenes. Consider nonnegative amplitude mixtures only after calibration data support a distribution. No real radar data, live throughput, SDR fusion, experimental transmission or private data. Only radar-inversion branch modified.
