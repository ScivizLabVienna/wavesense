# Range-Doppler PSF displacement uncertainty — iteration 9, 2026-12-10

Synthetic only. Follow-up to view-uncertainty: add uncertain response-center locations without changing detection or the predictive mean. Read main README, acquisition/calibration, research and experiment-log docs, main room simulator, track README and previous view-uncertainty audit/source before this experiment.

Reproduce from repository root:
```sh
node research/radar-inversion/psf-uncertainty.mjs > /tmp/psf-uncertainty.json
```
[Source](psf-uncertainty.mjs) and [full metrics and per-fold results](psf-uncertainty-results.json). Parent source: view-uncertainty.mjs at 503c6eb9d61fdfd13b012246992a40ffd5481142. Core JS executed twice with only final console output replaced by a return; exact JSON equality. Eighteen algebraic unit assertions, including six new checks for finite-difference derivatives, zero support, shared-shift sum and unchanged active mask/marginals, plus inherited per-scene checks passed. Node CLI not independently executed.

## Method
Fresh seeds 481307 + 191*regime_index + 53*replicate; two layouts, six regimes (empty, changed empty, mixed, stationary, changed clutter, dropout), three conditions. 36 frames, 72 target instances and 174 independent receiver folds (55,680 bins). Independent here means the held-out receiver is excluded from fitting, not statistically independent samples. Twelve empty calibration observations per scene; held-out live data not used to fit atoms or set covariance. Same nominal prediction, fixed dictionary, range/Doppler widths .68/.85 bins, same detector and thresholds as prior iteration.

For nominal amplitude-weighted atom a, derivative of its Gaussian response with respect to range center is a*(j-r)/.68^2, and Doppler center a*(k-d)/.85^2. The nominal support mask is frozen (hard cutoff, no derivatives across boundaries). Use first-order random shifts with illustrative SD .5 bins per axis and CV=.5 independent amplitude variation. Compare independent diagonal variance, low-rank within-atom independent shifts, and receiver-level shared shifts (sum derivative columns before covariance). Include shift-only and previous fixed/empty-calibrated/amplitude-only models. All covariances add to empty-calibrated noise; no parameter fitted to held-out tensor. A first-order Gaussian approximation allows negative values, does not model shape-width changes, new reflections, or shifts across a support boundary; assumed half-bin jitter is not measured. Predicted active mask is unchanged, nominal mean >=.05. Off-active means below this threshold, not necessarily zero predicted power.

## Results (NLL per bin, lower better)
| Condition | Diagonal amplitude | Joint amplitude | Diagonal amplitude + shift | Joint amplitude + shift | Joint shared shift + amplitude | Joint shift only |
|---|---:|---:|---:|---:|---:|---:|
| Nominal | -.944 | -.605 | -1.071 | -.942 | -.818 | -.752 |
| Noise/geometry shift | .779 | 1.456 | .437 | .956 | 1.175 | 1.819 |
| Aspect shift | 2.428 | 2.609 | 2.186 | 2.364 | 2.469 | 4.731 |

All compared amplitude CV=.5. Diagonal amplitude+shift improves on diagonal amplitude alone in each condition; low-rank independent shifts improve on amplitude-only joint covariance but diagonal still wins. Shared shifts worse than candidate-independent shifts. This does not establish physical independence, or a new spatial detector.

| Condition | Active coverage: amplitude only -> amplitude+shift (diagonal) | Off-active coverage: amplitude+shift | Overall coverage: amplitude+shift |
|---|---:|---:|---:|
| Nominal | 79.1% -> 94.9% | 94.2% | 94.2% |
| Noise/geometry shift | 77.7% -> 91.4% | 80.6% | 81.2% |
| Aspect shift | 72.3% -> 90.4% | 80.1% | 80.8% |

Nominal marginal target 95%, not simultaneous tensor coverage. Off-active undercoverage remains severe: adding uncertainty only around predicted returns cannot describe missed returns, background changes or incorrect noise estimates. Folds and bins are correlated, no significance intervals. Mean all-bin interval widths for diagonal amplitude+shift .211/.346/.358 synthetic power units, versus .194/.322/.328 for amplitude only.

Detection regression (F1 at 1.25 m, 24 truth instances per condition): raw 13.3/11.7/5.0%, column notch 16.7/23.2/12.9%, background column 47.6/45.8/40.5%, sparse pursuit 84.6/63.6/51.9%, consistency >=3 87.5/75.0/60.4%. No detector changes, no improvement claimed from covariance; across-iteration seed differences prohibit comparing F1 as a method improvement.

## Source and hardware falsification
Gneiting & Raftery, JASA 102(477), 2007, DOI [10.1198/016214506000001437](https://doi.org/10.1198/016214506000001437), [publisher](https://doi.org/10/c6758w): verified primary bibliographic entry; proper logarithmic scores motivate comparison, not a radar-specific validation. Toledo et al., [Absolute calibration method for FMCW cloud radars based on corner reflectors](https://amt.copernicus.org/articles/13/6853/2020/), 16 Dec 2020, DOI 10.5194/amt-13-6853-2020: primary article documents range-dependent calibration and alignment/clutter effects at 95.64 GHz; not evidence for the 24 GHz low-cost module or this covariance model. No implementation reused. Vendor [HMMD wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) failed to load this run; protocol claims remain documented in track README, not independently reverified or measured here.

Hardware gate: use independent repeated reflector range and radial-velocity sweeps with sub-bin increments and repeated stationary holds, across units and sessions. Fit empirical PSF center and width versus range/angle/speed on training sweeps, assess shared versus per-return covariance on held-out multi-reflector recordings, quantify noise floor and off-support residuals on independent empty sessions. Compare joint NLL, marginal coverage and interval widths, plus spatial detection separately. Reject models with poor off-support coverage or a calibration mismatch; do not fit residuals using held-out target data. Test nonlinear shifted-kernel mixtures and separate off-support clutter/noise model next. Keep existing sparse/consistency detector as reference. No real data, SDR fusion, experimental transmission or live throughput claim. No changes outside this branch.
