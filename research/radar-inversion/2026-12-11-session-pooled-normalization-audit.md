# Pooled session normalization — 2026-12-11

## Decision
A transductive, permutation-equivariant score reduces independent reference-session requirements from 118 to 19, with a meaningful sensitivity loss. With 39 sessions it comes closer to the large split baseline. Keep as an offline candidate diagnostic; do not activate any automatic reconstruction weighting. No new reconstruction metrics.

## Reproduce
`node research/radar-inversion/session-pooled-normalization.mjs > /tmp/session-pooled-normalization.json`

Source blob 97f35d863e88b2017ef30054c8e084fe09247f90; results blob 14e0c022aeb68edaa8f0da1f2440a0cde61b0766. Two identical executions of the committed source function in the tool JS runtime, 11,012 assertions each; fetched both committed blobs and checked results. Node v22.16.0 exists in container but GitHub DNS resolution failed, so direct checkout/CLI execution remains unverified. Main README, all three main docs, room10m experiment, track README and previous normalization implementation, results and audits inspected.

## Model and test
Fresh seed 261211109, 1,000 independent Monte Carlo replicates, nine test conditions each; five receivers, four frames and 12 signed projected residual coordinates per receiver (two inside fixed nuisance basis, ten outside). Same simplified Gaussian model as the previous normalization experiment, including known simulator energy scales; not raw radar tensors. Independent training pool of 79 sessions and calibration pool of 39 sessions per replicate; 5/19 variants use prefixes of same pools. Test observation shared across all methods; separate test sessions per condition. For pooled methods, compute log-energy median and IQR on the union of calibration and the test observation, apply identical transform to all observations, use maximum of standardized inside/outside scores, and rank the test among all scores with conservative ties. Never pool sequential test observations or persist the fitted test-dependent normalization. No separate normalization training sessions are needed for this particular score; physical nuisance-basis and energy-scale calibration still require separate data.

Under exchangeability of the n+1 observations conditional on any independently fitted basis and scale, the pooled transform is invariant to permutations, and score vector is equivariant. Thus a test label is uniformly assigned among scores conditional on the unordered sample, yielding a marginal rejection probability <= floor(alpha*(n+1))/(n+1), including ties. No need for test-independent score fitting in this symmetric construction. In every replicate, reassign each of 20 observations as test and check at most one rejection at 5%; also check reversed reference order and conservative ties. This is not a guarantee conditional on a fixed reference dataset, or for repeated tests, dependent or nonexchangeable sessions.

| Rejection (%) | Outside 19 | Split 118 | Split 24 | Pooled 19 | Pooled 39 |
|---|---:|---:|---:|---:|---:|
| Null | 6.0 | 5.4 | 6.2 | 6.4 | 6.3 |
| Outside weak | 23.2 | 19.8 | 17.8 | 18.4 | 20.6 |
| Outside strong | 92.3 | 91.6 | 74.0 | 84.9 | 90.2 |
| Inside variance weak | 4.8 | 9.1 | 8.3 | 9.7 | 8.6 |
| Inside variance strong | 5.0 | 68.3 | 51.1 | 59.2 | 65.5 |
| Inside mean weak | 4.7 | 11.2 | 10.7 | 9.9 | 11.0 |
| Inside mean strong | 5.1 | 70.8 | 53.0 | 60.1 | 67.9 |
| Mixed | 26.3 | 38.6 | 30.1 | 33.7 | 38.3 |
| Test-only energy gain x1.2 | 17.0 | 17.0 | 15.4 | 15.6 | 16.7 |

19 pooled sessions outperform 5+19 split for strong shifts and lose sensitivity versus 79+39 split. 39 pooled nearly recover the large split baseline here, not a proof of equivalence. Null pooled-19 empirical rate 6.4% (Wilson 95% 5.04–8.09%) is above nominal and the interval narrowly excludes 5%; report this finite Monte Carlo deviation, not an observed 5% rate. Permutation check passes in every replicate and rank validity follows from symmetry if exchangeability holds. Test-only 20% multiplicative energy gain violates the null exchangeability model and increases alarms to 15.6–16.7%, illustrating inability to isolate interference from gain changes. Weak shifts often missed. Wilson intervals describe simulation sampling uncertainty; paired counts for pooled19 vs split118 in JSON. No multiplicity or repeated testing adjustment.

## Sources and limitations
Angelopoulos, Barber and Bates, [Theoretical Foundations of Conformal Prediction](https://arxiv.org/abs/2411.11824v5), revised 2026-03-06, abstract checked 2026-12-11. The pooled score and symmetry argument are the experiment's design; no claim to reproduce that work. [Waveshare HMMD mmWave Sensor](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) inaccessible this run; documented 20x16 squared-amplitude words and nominal 0.7m gates from previous track audit remain unverified on actual firmware. All observations synthetic; fixed subspace, ideal known scales, no physical sessions, layout shifts, targets, raw data or SDR. Raw and height-column benchmarks were not rerun. No throughput measured. No SDR transmission.

Next: evaluate the diagnostic as a calibration-session gate in the existing held-out multi-target reconstruction simulator, comparing fixed inversion, raw/column and gated joint nuisance estimation; include changed furniture/gain, report stationary recall and localization at both tolerances. Gate rejection must not imply a person or a specific fault.
