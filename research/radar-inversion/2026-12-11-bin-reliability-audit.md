# Per-bin reliability weighting — 2026-12-11

## Decision
Retain unweighted consistency-filtered pursuit as the reference; neither soft receiver weights nor per-bin weighting is established as a default. On new paired scenes both reduce false positives, but residual weights frequently penalize legitimate target returns. Per-bin weighting is a candidate robust estimator, not a sensor health diagnostic.

## Reproduce
`node research/radar-inversion/bin-reliability.mjs > /tmp/bin-reliability.json`
Compare against [results](bin-reliability-results.json). The script pins the parent heldout-receiver.mjs blob 9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6. Experiment body executed twice in JS runtime, including re-fetch of committed code and results; complete JSON byte-identical. Node CLI wrapper and hash check not independently executed. 585 counted assertions plus inherited energy/residual checks, unit-weight equivalence and bin bound tests. Two initial script construction failures occurred before the successful execution; no failed experiment was committed. Current main README, HANDOVER, research plan, acquisition/calibration contract, experiment log, room simulator, branch README and preceding weighting audit consulted.

## Synthetic design and algorithm
12 new scene seeds, three placement families (third layout added), four regimes (mixed, stationary, directional, dropout), two frames per scene paired clean/fault: 48 frame evaluations, 144 truth instances (not independent targets), 72,960 live scalar bins across paired conditions. Seed 26126371+997*layout+179*regime_index. 12 empty reference frames per session; known synthetic beam/pose/gain/PSF mismatch; 0.7 m candidate grid; 0.2 m/s assumed Doppler spacing. In directional regime true target power multiplied by receiver/target-dependent factors .25,.5,1,1.8,2.5; no matching change in dictionary. Fault surrogate is a positive Gaussian lobe on one available receiver, peak .4,1.2 or 2.4 arbitrary power units, as in previous iteration. Not measured interference. No moved-furniture regime in this iteration.

Initial unweighted pursuit, candidate shortlist and raw/height-column baselines unchanged. After the initial fit, compute signed residual e_ik in original power units and standardized magnitude |e_ik| times the independent empty-calibration receiver weight divided by .05. Freeze bin multiplier max(.25,1/sqrt(max(1,|e_ik|*calibrationWeight_i/.15))) for a second pursuit. Both observation residual and dictionary are multiplied by this same multiplier (weighted squared loss). This is one Huber-inspired reweighting pass, not converged IRLS or an exact Huber optimizer; clipping at .25 limits suppression. Receiver-soft comparator uses previous residual-energy weighting. All pursuit methods require >=3 supportive views and original-unit signed predictive reduction >=4, evaluating unweighted inner products on the pre-add residual. That support statistic uses the full-input shortlist and is not independent validation. Weighted objective changes ranking and effective stopping; shortlist fixed, no fault truth in automatic inference. Truth enters suppression diagnostics and scoring only. Code retains unused hard/oracle comparators from parent adaptation; they are not reported as evaluated metrics.

## Results (F1)
| Method | Clean 1.25m | Fault 1.25m | Fault .75m |
|---|---:|---:|---:|
| Raw | 14.39% | 15.91% | 6.06% |
| Height column | 30.25% | 29.51% | 18.03% |
| Consistency >=3 | 70.00% | 66.67% | 55.13% |
| Soft receiver | 70.06% | 70.51% | 52.56% |
| Per-bin | 71.34% | 70.20% | 56.95% |

Fault per-bin: 53 TP / 26 FP / 19 FN vs unweighted 52/32/20; stationary 31/36 vs 29/36 at 1.25m. Matched-only mean error rises from .577 to .592 m (loose tolerance). Directional fault subset F1: baseline 45.0%, soft receiver 51.43%, bin 48.48%. No fine localization claim. Clean per-bin suppression 978/36,480 live bins, including 450/1,230 (36.59%) nonfault bins near true target centers. Fault per-bin suppression 1,257/36,480; 179/264 (67.80%) planted-fault bins (added power >=.2) and 455/1,214 (37.48%) nonfault bins near genuine targets. Near-target defined by +/-1 bin in both axes of simulated true center. These are geometric proxy counts, not ground-truth scattering support; overlapping bins counted once. No uncertainty intervals, correlated frames, small number of layouts, illustrative parameters. No actual RF data, SDR fusion or real-time measurements.

## Sources and next falsification
Vendor [HMMD wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) reverified 2026-12-11: documented 20 Doppler x 16 range gates x four-byte squared amplitude, Doppler-major serialization, nominal .7 m gate. Actual firmware, Doppler calibration and debug rate still unmeasured. Huber 1964 [primary DOI](https://doi.org/10.1214/aoms/1177703732) resolved to publisher iframe, full article inaccessible here; no paper performance claims. The weighting formula above is explicitly defined and tested independently. Next compare a calibrated background-only reliability diagnostic against target-aware robust fitting, and evaluate spatially clustered bootstrap uncertainty by scene rather than treating bins or frames as independent. Physical validation remains essential.
