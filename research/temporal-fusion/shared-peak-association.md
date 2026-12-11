# Exclusive receiver-peak claims (2026-12-11)

Reviewed current main README, research/acquisition-calibration/experiment-log docs, temporal and room diagnostics, temporal branch README and preceding calibration-aware-association source, results and notes. Derived from calibration-aware-association.mjs (source commit daed4cf53bf5568340e26c77e1de26d9af41b453). Source commit 8107b00d7c201c73298599e96415f1de7af0bd7a; results 6bb6807e265d9e8b000325c4cb5c447faf313191.

## Reproduce
```sh
node research/temporal-fusion/shared-peak-association.mjs > /tmp/shared-peak-association-results.json
diff -u research/temporal-fusion/shared-peak-association-results.json /tmp/shared-peak-association-results.json
```
Three identical V8 numerical executions, including fetched committed source (only console output replaced by a return); 129,963 assertions, mostly repeated per-group exclusivity and covariance-diagonal checks, not independent unit tests. Standalone Node v22.16.0 is installed; git ls-remote failed DNS resolution, so independent CLI reproduction was not performed. Vendor wiki inaccessible this run; prior vendor description remains 20 x 16 x 4-byte power values, Doppler-major, nominal 0.7 m gates. Actual device calibration remains unknown. Primary publisher abstract rechecked: [Multiple Target Tracking With Unresolved Measurements](https://ieeexplore.ieee.org/document/9324997/), January 14 2021, DOI 10.1109/LSP.2021.3051858. It models unresolved and missed detections jointly; this heuristic is not that filter.

## Method
80 new synthetic scenes (10 regimes x 8 seeds), 48 render epochs at 0.25 s; 16,509 simulated tensors. Same preceding simulator and position-only baseline with fixed hyperparameters, new seeds (9385009 + 10007*modeIndex + 137*rep), added weak-target crossing (target 2 amplitude 0.35x) and equal-range passage (two targets at x=3.8/6.2 with opposite y motion, approximately equal range to bottom-center receiver near passage; not equal throughout). **Candidate positions are noisy proxies generated separately from the tensor**, not tensor reconstruction. Truth used only for simulation and scoring. No SDR. All methods receive identical proxy detections and packets. Compare position-only, prior uncertainty/freshness, exclusive peak claims (keep smallest absolute calibrated range residual; deterministic candidate-order tie break), and abstention (drop all claims to the same peak if multiple candidates claim it). A peak key is its integer range-Doppler cell within a single receiver packet, not a physical scattering-source ID. Retain the same strongest peak extraction per candidate as prior study. No alternate peak search, so exclusive assignment is not globally optimal and cannot recover separate Doppler peaks when strongest-peak extraction obscures them. Same position association, prediction and expiry; radial penalty is a capped mean, and no Doppler velocity state update. Claim counts include stale references before freshness filtering, whereas usedRadials counts fresh matched uses only. No known target counts used at inference.

## Results
18732 candidate-to-peak claims; 5206 (27.8%) belong to 2547 multiply claimed groups. Exclusive retains 16073; abstention retains 13526. Parallel-motion regime: 1494/2199 claims shared (67.9%). Same-cell reuse is eliminated among retained claims by construction, not proof of correct association.

| Method | TP/FP/FN (0.75 m xy) | F1 | ID changes | Fragments | Unmatched coasts |
|---|---:|---:|---:|---:|---:|
| Position | 6091/1287/437 | 87.60% | 271 | 84 | 772 |
| Uncertainty | 6102/1348/426 | 87.31% | 318 | 78 | 823 |
| Exclusive | 6108/1349/420 | 87.35% | 329 | 72 | 820 |
| Abstain | 6111/1370/417 | 87.24% | 338 | 72 | 838 |

Precision 82.56/81.91/81.91/81.69%; recall 93.31/93.47/93.57/93.61%. Parallel ID changes 38/42/55/57; equal-range passage 25/27/23/25; weak crossing 30/38/38/41. Empty/clutter false track-frame outputs 162/163/163/163. IDs gap-inclusive, not standard MOT IDSW or IDF1. No source-origin labels were generated for peaks (additive power mixtures), so cannot quantify correctly assigned individual radial claims. These fresh seeds share fixed trajectory families, not independent physical rooms or sessions. The synthetic model still lacks full beam patterns, extended scattering, clock errors, late arrival, coherent interference and calibrated noise. No claim of physical resolution or runtime.

## Decision
Negative result: hard peak exclusivity does not rescue Doppler-assisted association; it increases identity changes vs shared-peak uncertainty, particularly in parallel motion. Position-only remains the reference. Export ambiguity as provenance rather than evidence of identity. Next compare full receiver-local peak lists (including Doppler-separated alternatives at equal range) with joint track-conditioned assignment, explicit miss/clutter hypotheses and unresolved group measurements; compare against same position-only control on held-out families. Do not equate discrete peak exclusivity with physical source exclusivity. No hardware data, experimental SDR transmission or main/other track modifications.
