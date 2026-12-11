# Background drift and heavy-tailed prediction — iteration 10, 2026-12-10

Synthetic only. Main README and research/acquisition/experiment-log docs, main room and placement simulator excerpts, and previous track README, PSF audit, result and source were inspected. Main remains the hardware-gated baseline. Parent source: psf-uncertainty.mjs at 674b689f28941f5c81d26937bbe691d104284e9b. No hardware observations, SDR fusion, experimental transmission or live throughput measurements.

## Reproduction

From repo root:
```sh
node research/radar-inversion/background-uncertainty.mjs > /tmp/background-uncertainty.json
```
[Source](background-uncertainty.mjs) and [results](background-uncertainty-results.json). Executed the full source twice in the available JS runtime, replacing only the final console output with a return; complete generated JSON matched exactly. The committed results retain all aggregated scores and detection metrics, but omit the old model variants from the per-fold uncertainty objects to reduce file size. The CLI itself was not independently tested. 24 algebraic unit assertions, including six new checks (Gaussian limit, sign symmetry, tail fixture, identical mixture components, empty support and finite extreme log score), and inherited scene invariants passed.

New deterministic seeds 593117 + 191*regime_index + 53*replicate; two layouts, six regimes (empty, changed empty, mixed, stationary, changed clutter, dropout), three conditions. 36 frames, 72 target instances, 174 leave-one-receiver-out folds (55,680 spectral bins). Receiver data are excluded from candidate fitting, not statistically independent samples; the calibration data from the withheld receiver remain available. No live target observations from the withheld receiver set the mean or covariance. All detection thresholds, nominal atom mean, PSF derivatives and amplitude uncertainty retained. These seeds are distinct from the previous study.

## Method

The previous diagonal amplitude+shift model estimates a per-bin signal variance S from squared amplitude and PSF derivative columns and a pooled empty-calibration noise sigma. Its background residuals are undercovered in mismatch conditions. Test a zero-centered two-normal mixture with variances S+(a*sigma)^2 and S+(4*a*sigma)^2, with fixed contamination probability p. Compare a=1.5 or 2 (p=0), p=.05 or .15 (a=1), and a=1.5,p=.05. All choices fixed before the new test; illustrative, not inferred or measured. This changes background noise, not signal variance or predicted geometry. Compute product-density negative log score via stable log-sum-exp, and central marginal 95% intervals by numerical inversion of the mixture CDF (normal approximation Abramowitz-Stegun 26.2.17). This is not a coherent scattering model, and mixture component probabilities are not probabilities of an object or interference event. Signed residuals can be negative even though raw power is nonnegative.

## Results

Per-bin negative log likelihood (lower better); off-active marginal coverage (nominal target 95%); mean all-bin interval width in synthetic power units. Active mask is nominal predicted mean >= .05, not ground truth.

| Condition | Method | NLL | Off-active coverage | Width |
|---|---|---:|---:|---:|
| Nominal | Diagonal amplitude+shift | -.994 | 94.29% | .211 |
| Nominal | Noise 1.5x | -1.198 | 99.17% | .298 |
| Nominal | Noise 2x | -1.136 | 99.55% | .385 |
| Nominal | Mixture 5% | -1.500 | 97.46% | .240 |
| Nominal | Mixture 15% | -1.458 | 99.54% | .380 |
| Nominal | Noise 1.5x + mixture 5% | -1.398 | 99.46% | .341 |
| Noise/geometry shift | Diagonal amplitude+shift | .850 | 80.67% | .348 |
| Noise/geometry shift | Noise 1.5x | -.146 | 91.26% | .495 |
| Noise/geometry shift | Noise 2x | -.364 | 94.20% | .642 |
| Noise/geometry shift | Mixture 5% | -.610 | 86.96% | .397 |
| Noise/geometry shift | Mixture 15% | -.665 | 94.08% | .634 |
| Noise/geometry shift | Noise 1.5x + mixture 5% | -.660 | 92.80% | .568 |
| Aspect shift | Diagonal amplitude+shift | .928 | 80.44% | .354 |
| Aspect shift | Noise 1.5x | -.107 | 91.12% | .500 |
| Aspect shift | Noise 2x | -.340 | 94.13% | .647 |
| Aspect shift | Mixture 5% | -.592 | 86.88% | .402 |
| Aspect shift | Mixture 15% | -.648 | 93.98% | .639 |
| Aspect shift | Noise 1.5x + mixture 5% | -.646 | 92.67% | .573 |

The 5% mixture improves nominal NLL substantially with a modest width cost but remains badly undercovered under mismatch. The 15% mixture improves mismatch coverage close to 95% while expanding intervals about 80%, and overcovers nominal background. No universal selection or calibration claim. The wider models can mask actual unexplained signal rather than fix mean predictions. Per-bin product scores ignore spatial correlation; no uncertainty intervals for reported aggregate differences, no calibrated simultaneous tensor coverage. Model selection on these results would require a new evaluation suite. The simulator still contains additive synthetic delayed reflection surrogates, changes in noise and geometry together, and no coherent multipath. The same seeds across conditions need not have identical noise realizations because visibility affects draw order.

Detection regression at 1.25 m tolerance (24 target instances per condition): raw F1 13.3/6.7/10.0%; column with notch 21.3/20.4/22.7%; background column 52.8/51.8/48.2%; pursuit 79.2/63.6/68.7%; consistency >=3 78.4/71.4/75.5% (nominal/noise shift/aspect shift). No detector changed. The new uncertainty does not improve localization, and the detector's modest nominal loss under consistency filtering is retained rather than hidden.

## Sources and physical falsification

Gneiting & Raftery, *Strictly Proper Scoring Rules, Prediction, and Estimation*, JASA 102(477), March 2007, DOI [10.1198/016214506000001437](https://doi.org/10.1198/016214506000001437), [author-hosted article](https://sites.stat.washington.edu/raftery/Research/PDF/Gneiting2007jasa.pdf), checked 2026-12-10. Primary article establishes the logarithmic scoring rationale, not this particular mixture or radar performance. No paper implementation reused. Vendor [HMMD wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) again inaccessible during this run; protocol remains the documented but physically unverified contract in the track README.

Next physical test: collect separate empty-room sessions at several gain/temperature/interference conditions, each with single-radar and simultaneous five-radar acquisition; use training sessions to estimate a per-receiver background scale and contamination probability, then freeze them. Hold out entire sessions, including moved furniture and stationary reflectors introduced after calibration; test per-bin NLL, coverage, width, residual sign and clustered exceedances (range/Doppler adjacency), and recall/precision separately. Distinguish gain drift, coherent clutter change and missed targets. Never use live residuals to silently widen uncertainty before reporting detection confidence; if a calibration or interference validity gate fails, mark measurements uncertain or missing. Reject models that merely cover all residuals through broad intervals or degrade target detection. Preserve raw local captures and publish only aggregate/synthetic material.

Research decision: keep sparse pursuit and conditional consistency filtering as reference detectors, treat the background mixture as a diagnostic only, and next compare independent-bin versus block-correlated background contamination / independent-session calibration. No new calibrated sensor resolution or real-time performance claim.
