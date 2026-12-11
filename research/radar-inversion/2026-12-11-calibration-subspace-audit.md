# Calibration-derived nuisance projection — 2026-12-11

Synthetic only. Main README, research/acquisition/experiment docs, room simulator and placement diagnostic, radar track README, preceding signed-contamination audit, and relevant inversion sources inspected. Main head 0e0b8c44c825c907d722a314da9c2ce59f094e4b remained unchanged through source/results commits. Starting research head c9eaa03c04b845bffe66f653af002fd906d48766.

## Reproduce

```sh
node research/radar-inversion/calibration-subspace.mjs --fixture-only
node research/radar-inversion/calibration-subspace.mjs > /tmp/calibration-subspace.json
```

[Source](calibration-subspace.mjs), commit f773dede5724bc0d8fd2ac75af4b6cbe03778579; [results](calibration-subspace-results.json), commit de96a355b8130f6b1d7ecd1b189101f016525056. Parent cross-receiver-consistency.mjs blob b043b9322f3d986a6e966b55b4f348cd45589814. Source checks exact unique replacement markers; the wrapper does not itself verify the parent hash. Full numerical result reproduced byte-for-byte fieldwise from the fetched committed source in a JS runtime; fixture executed twice before commit and once after, 199 assertions per execution. The published results JSON adds two metadata fields (parent_blob and notes) outside the CLI result. Independent Node CLI wrapper not executed.

## Model and limitations

For each sensor independently, center 48 empty-room calibration tensors, estimate two orthonormal covariance eigenvectors U by 50 power iterations with deflation, and remove fraction f of their component in a signed residual y: y' = (I - f UU^T)y. Compare f=0, 0.5, 1. No target-bearing live frames used to learn U, no oracle target count or positions supplied to detection. Pure linear algebra diagnostic, no claim of external paper reproduction. For hard projection, retained target energy is ||a||² - ||U^T a||². A true reflection in the nuisance span is indistinguishable from that nuisance by projection alone. Soft projection reduces rather than solves the loss. Rank and fraction are fixed experimental choices, not calibrated or optimized.

Fixtures: seed 26121107+137*replicate; 12 independent synthetic rank-two fits, 48 empty calibration frames each (576 total), 192 stable and 192 shifted held-out empty tensors, and 60 noiseless probe responses per fraction. Signed residual lobes plus Gaussian noise, not measured power statistics. Probe amplitude retention is dot(y',a)/dot(a,a); energy retention is squared norm ratio. These are isolated spectral responses, not body surfaces or spatial resolution.

| Fixture | Half projection energy retained | Hard projection energy retained |
|---|---:|---:|
| Stable empty interference plus noise | 60.54% | 47.39% |
| Shifted empty interference plus noise | 91.31% | 88.42% |
| True response aligned with nuisance | 26.01% | 1.34% |
| True response one range bin away | 73.12% | 64.16% |
| Stationary response far from nuisance | 99.99% | 99.98% |

## Paired detector smoke test

Seed 26121301+179*regime_index+43*layout; two independently randomized furniture/target layouts per regime (mixed, stationary, empty_drift), one frame each, three conditions (18 frames, 36 target instances across conditions; 12 targets including 8 stationary per condition). Parent geometry mismatch and receiver noise perturbations enabled in ALL conditions: "nominal" means only no planted low-rank interference. Same layout seeds across conditions and methods. Nuisance is a nonnegative addition of two Gaussian spectral lobes per sensor with deterministic varying coefficients; shifted condition moves the lobes in range and Doppler after calibration. No claim that this is a real mutual-interference mechanism. Empty drift moves furniture after calibration; no participants in calibration. The per-frame nuisance RNG is independently seeded with a linear seed formula; this is not an empirically validated temporal process.

Use identical observations for raw, height-column, background, pursuit and consistency comparisons within conditions. For the new methods subtract the calibration mean, project the signed residual, add the mean back and use the existing background backprojection and pursuit with consistency>=3; do not clip the intermediate signed residual. Importantly the pursuit dictionary remains UNPROJECTED, so this is a deliberately mismatched preprocessing diagnostic, not a fully consistent generalized least-squares estimator. Thresholds inherited without tuning. Results at 1.25m / 0.75m matching tolerance (F1 percentages):

| Condition | Raw | Height column | Background | Pursuit | Consistency>=3 | Half projection | Hard projection | Consistency>=4 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| No planted nuisance | 6.7/3.3 | 8.9/4.4 | 42.9/33.3 | 66.7/42.4 | 69.2/46.2 | 69.2/46.2 | 69.2/46.2 | 69.6/52.2 |
| Stable nuisance | 3.3/3.3 | 6.9/3.4 | 45.0/35.0 | 47.4/36.8 | 57.1/42.9 | 76.9/46.2 | 81.5/44.4 | 57.1/47.6 |
| Shifted nuisance | 3.3/0 | 3.3/3.3 | 37.0/22.2 | 36.7/24.5 | 46.2/30.8 | 51.3/35.9 | 50.0/25.0 | 64.0/48.0 |

Stable nuisance hard projection improves 1.25m F1 and stationary matches from 5/8 to 7/8, but at 0.75m it loses a stationary match (4/8 vs 5/8). Under shifted nuisance hard projection lowers 0.75m F1 and still emits 18 false peaks at 1.25m. The stricter unchanged consistency>=4 baseline is better under shifted nuisance at both tolerances. Sample size is small; conditions are paired, not independent samples. No production choice justified. No real scenes, SDR fusion, latency or throughput measurements.

## Decision and falsification

Do not enable hard projection in the reference pipeline. Next compare a projected dictionary and explicit regularized joint nuisance/target fit, report template overlap and reject unobservable hypotheses rather than dividing by a near-zero projected norm. Keep original unprojected evidence and provenance. On hardware collect repeated empty-room calibration sessions with each 24 GHz unit alone and together, then independent stationary and moving known reflector trials, including overlapping spectral bins and shifted clutter. Report nuisance basis stability, projected target norm, residual energy, false alarms, stationary recall and localization at fixed tolerances. Refit only from independent empty calibration; never learn from occupied validation frames. No transmit with ESP SDR.

Primary vendor source rechecked: https://www.waveshare.com/wiki/HMMD_mmWave_Sensor (Module Report Data / Debug Mode; Terminology Explanation). Documented 16x20 squared-amplitude 32-bit words, range gates within each Doppler index, 70 cm nominal gate. Actual S3KM1110-based firmware stream, Doppler mapping, clutter processing and scaling not measured; no hardware protocol validation claimed.
