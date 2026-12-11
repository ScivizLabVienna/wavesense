# Shared background contamination states — 2026-12-10, iteration 11

Synthetic only. Main README, HANDOVER, docs/research.md, experiments/room10m.mjs, track README and previous background-uncertainty audit/source inspected. Main head at start: 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Parent track head: 3e7d35252285f99c6c11f4ec107396d0924fc739.

## Reproduction

```sh
node research/radar-inversion/block-contamination.mjs > /tmp/block-contamination.json
```

[Source](block-contamination.mjs), [results](block-contamination-results.json). The committed results omit older uncertainty variants from scores and foldRows, preserving all detection metrics. Seven new unit assertions plus 24 inherited assertions passed, alongside scene invariants. The controlled fixture and seven tests were executed twice with identical results; the complete receiver suite was successfully executed once from the fetched committed source in the JS runtime (only the final console output changed to a return). An initial attempt to execute the full suite twice in one invocation exceeded the runtime time limit; no results from that attempt are claimed. Node v22.16.0 is installed locally, but GitHub DNS fails in the container; Node CLI not independently run.

## Model

Prior diagonal mixture has per-bin contamination probability p, background variance sigma² or (4 sigma)² and fixed diagonal signal variance from amplitude/PSF columns. Replace independent Bernoulli states with one state per nonoverlapping 2×2, 4×4 or full receiver tensor block. Given the state, residuals remain independent centered Gaussians. The block likelihood is the weighted sum of the two products of Gaussian densities; evaluate in log space. One-bin marginals are mathematically unchanged, so marginal coverage and width are identical by construction. Dependence is in squared residual magnitude, not signed covariance; this is not a coherent RF interference model. Fixed p=.05 or .15; no live residual fitted to select parameters. Fixed tile boundaries are an untested design choice.

Primary reference: Gneiting & Raftery, *Strictly Proper Scoring Rules, Prediction, and Estimation*, JASA 102(477), March 2007, DOI [10.1198/016214506000001437](https://doi.org/10.1198/016214506000001437), [author-hosted article](https://sites.stat.washington.edu/raftery/Research/PDF/Gneiting2007jasa.pdf), verified publication metadata and introductory discussion on 2026-12-10. Joint log score is the evaluation criterion; this specific tile model is our diagnostic, not their algorithm. [Vendor protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) unavailable during this run; no new protocol or physical claim.

## Controlled falsification fixture

Seed 905173, five regimes × 500 8×8 tensors = 160,000 synthetic scalar residuals. Generator draws state independently for each true block; offset case shifts the generating grid by one bin along both axes. All models have the same exact one-bin distribution. NLL per bin, lower better:

| Generator | Independent | 2×2 | 4×4 | Whole tensor |
|---|---:|---:|---:|---:|
| Independent | 1.794 | 1.889 | 2.081 | 2.252 |
| Aligned 2×2 | 1.798 | 1.720 | 1.930 | 2.176 |
| Offset 2×2 | 1.809 | 1.913 | 2.033 | 2.215 |
| Aligned 4×4 | 1.798 | 1.716 | 1.651 | 1.927 |
| Whole tensor | 1.747 | 1.672 | 1.613 | 1.596 |

The aligned generating model wins, a sanity check rather than evidence for the real radar. A one-bin offset makes the correct nominal tile size worse than independent scoring. This is a material brittleness in fixed boundaries.

## Multi-target held-out receiver check

Fresh seeds 714823 + 191*regime_index + 53*replicate; two sensor layouts, six regimes, three conditions, 36 frames, 72 target instances, 174 receiver-held-out folds (55,680 spectral bins). Mean and candidate fitting inherited unchanged. Calibration samples from the withheld receiver remain available, its live observations do not enter the fit. No injected block state in this simulator; dependence arises from its existing structured errors and differing receiver noise. Folds share scene information and are not independent statistical replicates.

Joint NLL per bin, fixed p=.05:

| Condition | Independent | 2×2 | 4×4 | Whole tensor |
|---|---:|---:|---:|---:|
| Nominal | -1.496 | -1.512 | -1.514 | -1.420 |
| Noise/geometry shift | -.677 | -.745 | -.812 | -.817 |
| Aspect shift | -.643 | -.713 | -.784 | -.761 |

At p=.15, 4×4 scores -1.509 / -.833 / -.805. At p=.05 marginal coverage is 97.38/87.62/87.36% across conditions for every block size, so improved joint score does NOT repair undercoverage. At p=.15 these are 99.33/94.32/94.06% with wider intervals. Fixed 4×4 has useful predictive scores but choosing it after reviewing these results requires a separate held-out suite. Whole tensor performs poorly under nominal conditions. No confidence intervals on score differences; no hardware calibration.

Detection reference F1 at 1.25 m, unchanged detector on new scenes (24 target instances per condition):

| Condition | Raw | Column/notch | Background column | Pursuit | Consistency >=3 |
|---|---:|---:|---:|---:|---:|
| Nominal | 17.1% | 30.8% | 56.3% | 86.8% | 92.0% |
| Noise shift | 8.3% | 24.4% | 48.8% | 84.2% | 89.8% |
| Aspect shift | 10.0% | 24.7% | 40.0% | 61.5% | 72.0% |

These detection differences reflect new seeds, not the uncertainty intervention. The consistency filter loses two true targets under noise shift and aspect shift relative to pursuit but removes six and thirteen false positives respectively. No geometry improvement claimed.

## Next gate

Retain the detector; consider a mixture over shifted partitions or a calibrated residual covariance, compare to independent-bin models with fixed marginal distributions. Before physical use, collect independent empty and reflector sessions with single-radar vs concurrent-radar operation, varying temperature and authorized settings. Estimate empirical dependence of squared residuals vs range/Doppler separation, signed covariance separately, and block exceedance counts, using training sessions only. Freeze parameters and assess joint scores, marginal width/coverage, cluster calibration and detection on untouched sessions. Reject models that fail shifted-boundary or session transfer tests. Keep all raw recordings private. No SDR fusion, experimental transmission, hardware or live throughput claim.
