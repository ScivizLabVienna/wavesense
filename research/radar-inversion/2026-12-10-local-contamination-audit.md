# Local latent variance chains — 2026-12-10

Synthetic only. Main README, docs/research.md, experiments/room10m.mjs, radar track README, preceding shifted-contamination audit and both parent implementations inspected. Main head initially 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Previous track audit db4f643c9edbf631b2e162cbf8d5c5fb8286e8a0. This increment changes only held-out scoring, not the detector.

## Reproduce
```sh
node research/radar-inversion/local-contamination.mjs --fixture-only
node research/radar-inversion/local-contamination.mjs > /tmp/local-contamination.json
```
[Implementation](local-contamination.mjs) source commit dd65b4525dd3933840871ae3c8c6e829c9a4f92c; [results](local-contamination-results.json) add source and dependency blobs to output. Fixture executed twice with exact equality; full suite executed once from fetched committed source in JS (Node CLI wrapper replaced with equivalent text arguments). Node CLI not independently run. 19 new assertions each execution, exact enumeration of a four-bin latent chain, degenerate mixture parity, transpose, extreme values, singleton, numerical normalization and marginal checks. Inherited iid parity checked in each held-out fold; counts exclude inherited assertions.

## Model
Each range row (Doppler chain) or Doppler column (range chain) has independent stationary binary latent variance states, P(z'=1|z)=rho*z+(1-rho)*p. Conditional centered Gaussian variance is previous signal variance plus either sigma² or (4 sigma)². Uniform mixture of rho={0,.65,.9} per chain, independently marginalized, then a uniform mixture over the two axis models (local). Hybrid is an equal mixture of local and previous multiscale joint density. Forward recursion in log space gives exact likelihood under each chain; no max over latent states, no test-data fit of parameters, no choice of axis after scoring. All models share the same one-bin marginal, hence same nominal marginal intervals. This is a model of adjacent residual magnitudes, not signed covariance, coherent RF or physical interference removal. Local persistence can vary across chains, not within a chain; axis is globally mixed, not selected per patch.

Method reference: L.R. Rabiner, *A tutorial on hidden Markov models and selected applications in speech recognition*, Proceedings of the IEEE 77(2), February 28 1989, [DOI](https://doi.org/10.1109/5.18626). Publisher metadata verified 2026-12-10; use of standard forward recursion, not a reproduction of speech experiments. [Vendor protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) unavailable during this run; last branch audit verified documented 16×20 squared-amplitude Doppler-major format, actual firmware remains untested.

## Fixture results
Seed 26012171; eight regimes × 160 tensors × 320 bins = 409,600 observations. p=.15 and broad SD multiplier 4. NLL per bin, lower is better.
| Generator | Independent | Prior multiscale | Local chain | Hybrid |
|---|---:|---:|---:|---:|
| iid | 1.809 | 1.813 | 1.823 | 1.815 |
| row_markov | 1.803 | 1.806 | 1.773 | 1.775 |
| column_markov | 1.801 | 1.803 | 1.770 | 1.772 |
| mixed_rows | 1.782 | 1.786 | 1.755 | 1.757 |
| local_offsets | 1.814 | 1.802 | 1.802 | 1.798 |
| block4 | 1.805 | 1.679 | 1.760 | 1.681 |
| whole_frame | 1.744 | 1.596 | 1.648 | 1.598 |
| signed_row_offset | 2.075 | 2.064 | 1.974 | 1.974 |

The local model improves on planted directional chains, not on 4×4 block or frame-wide contamination. For inconsistent local offsets, hybrid wins only 91/160 versus prior multiscale; small mean gain. Hybrid pays a small penalty on iid, block4 and whole-frame generators. The signed-row offset generator adds correlated signed means, which no candidate actually models: better NLL there does not establish signed covariance correctness. These are illustrative residual fixtures and not measured spectra.

## Fresh scene check
Seed 26013001+113*layout, mixed regime only, two new layouts per condition, six synthetic scene observations, 18 target instances, 30 withheld-receiver folds = 9,600 bins. Folds and conditions are not independent (conditions reuse target-layout seeds). Same simulator family and previous frozen prediction mean; withheld live receiver excluded from fit. p=.05:
| Condition | Independent | Prior multiscale | Local chain | Hybrid | Marginal coverage all |
|---|---:|---:|---:|---:|---:|
| nominal | -1.476 | -1.496 | -1.489 | -1.495 | 97.09% |
| noise_shift | -0.618 | -0.820 | -0.744 | -0.818 | 87.28% |
| aspect_shift | -0.563 | -0.772 | -0.696 | -0.770 | 87.25% |

At p=.15 coverage is nominal 98.81%, noise_shift 93.88%, aspect_shift 93.66%; no claim of calibrated hardware probabilities. No local chain or hybrid improvement over the previous multiscale model on these three paired condition aggregates at p=.05. The old model remains the reference. Detector F1 at 1.25m for raw / height-column / background-column / pursuit / consistency respectively: nominal 18.2/22.2/57.1/85.7/100%; noise shift 18.2/45.5/60/70.6/80%; aspect shift 18.2/27.3/50/58.8/76.9%. Only six target instances per condition, no detector change or generalization claim.

## Decision and falsification
Do not promote the new model based on planted fixtures. Next, inspect signed and squared residual autocorrelation separately; test a signed low-rank nuisance baseline on independent empty-room and moving-reflector sessions. Compare one-at-a-time vs simultaneous radar operation, without modifying SDR transmission. Fit parameters only from calibration/training sessions; evaluate joint score, conditional cluster exceedance, marginal width and coverage, and detector false positives/recall on held-out layouts and sessions. No physical data, calibrated geometry, real throughput or SDR fusion. Keep all raw recordings private.
