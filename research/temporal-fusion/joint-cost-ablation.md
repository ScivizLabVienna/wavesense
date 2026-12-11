# Joint radar peak cost ablation — 2026-12-11

## Reproduction and scope

From repository root, Node.js 22 or compatible (Object.groupBy required):

```sh
node research/temporal-fusion/joint-cost-ablation.mjs > /tmp/joint-cost-ablation-results.json
diff -u research/temporal-fusion/joint-cost-ablation-results.json /tmp/joint-cost-ablation-results.json
```

Source derived from joint-peak-hypotheses.mjs blob 29a8adf3dcf367f395ac91d005ad00bc7bfc2edc; prior report 7b23479f57dc80fd575b9e54dcbc28b9991ee0b4. Reviewed current main README and HANDOVER, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, room10m and temporal diagnostic, and track README, preceding experiment source and results. Main at 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Branch diverged from main, not merged. Three exact numerical V8 runs (including fetched committed source; only console output replaced by a return), with identical serialized outputs. The previous bank's position, uncertainty and joint per-regime metrics exactly match the previous committed results. Local Node v22.16.0 available; git ls-remote failed DNS resolution of github.com, so independent Node CLI execution not verified. Code commit 37ff047c68cfb7850c9ca5ed92012108cb4d0a68; metrics 07ea05bc044568a59aee20123523e7fd6aa87fd2; committed results read back and parsed.

Primary references checked December 11: [Reid, An Algorithm for Tracking Multiple Targets, IEEE TAC 24(6), 843–854 (1979)](https://ieeexplore.ieee.org/abstract/document/1102177/authors), DOI 10.1109/TAC.1979.1102177. Joint assignment alternatives are motivated by measurement-origin ambiguity, but our one-epoch heuristic is not probabilistic MHT and does not maintain a hypothesis tree. [Waveshare HMMD Debug Mode](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) specifies Doppler-major 20 × 16 × four-byte squared amplitude payload, 1280 bytes before framing. Physical firmware behavior, bin scale/sign/zero, timing and calibration not measured; simulation retains range-major internal arrays and assumed 0.2 m/s Doppler bins. No SDR observations used or transmissions attempted.

## Controlled comparison

Prior bank replay base seed 9487009; fresh bank base seed 19761231. In each bank seed = baseSeed + 10007*modeIndex + 137*rep. 10 regimes × 8 scenes × 48 nominal 0.25 s epochs per bank; 160 total scenes, 80 new; 16,522 replay + 16,480 fresh synthetic tensors; 162,370 + 161,415 explicit assertions per combined execution. Fresh bank changes random seeds only; paths, radar layout and regime families are inherited, not independent spatial/physical holdout. No truth IDs, exact positions or counts passed directly to tracker; noisy position candidates are simulated from truth, NOT reconstructed from tensors. All methods use identical candidates and tensor draws. No changes to state updates, birth/death, maximum-cardinality positional matching or calibration logic.

Compare position-only, strongest-peak uncertainty, joint singleton/miss (range plus Doppler), joint range-cost-only and joint Doppler-cost-only. The latter two zero one predicted-state cost term while preserving the previous partition search, range gate to candidates (0.7 m), fresh reference test, strict two-axis peak extraction, 2.5 miss cost, and receiver averaging scale (1.5). No merged group mode in this ablation. Range-cost-only does **not** mean Doppler-independent sensing: peak extraction and calibration still use Doppler. Doppler-cost-only still uses range to select compatible peaks. Heuristic range residual scale 0.6 m; capped Doppler innovation uses inherited uncertainty terms. No Doppler measurement update to filter state. Test invariance of omitted cost terms, combined cost and per-scene truth accounting. Legacy staleUsed only instruments strongest-peak method; joint methods explicitly check packet calibration age, not a counted audit of all joint selections. Cost units and relative weights are not likelihood-calibrated. All ablation choices fixed before execution of new bank.

## Fresh-seed results

| Method | TP / FP / FN (0.75 m xy) | F1 | ID changes | Fragments | Unmatched coasts |
|---|---:|---:|---:|---:|---:|
| Position | 6133 / 1234 / 395 | 88.28% | 245 | 62 | 777 |
| Strongest uncertainty | 6132 / 1293 / 396 | 87.90% | 317 | 66 | 825 |
| Joint combined | 6129 / 1190 / 399 | 88.52% | 261 | 66 | 754 |
| Joint range cost | 6127 / 1142 / 401 | 88.82% | 229 | 65 | 720 |
| Joint Doppler cost | 6130 / 1254 / 398 | 88.13% | 261 | 66 | 786 |

Range cost vs position: precision 84.29 vs 83.25%, recall 93.86 vs 93.95%, matched-only velocity RMSE 0.475 vs 0.480 m/s. Fresh stationary matches all methods 369/384; complete outage matches 42/43/43/40/43 of 192 respectively (predictions, not measurements); empty/clutter outputs 162 each (53 unmatched coasts). Crossing ID changes 17/33/24/21/20; parallel 43/56/52/40/39. Range cost reduces false detections but crossing ID changes worsen vs baseline and overall fragmentation increases. ID changes are gap-inclusive matched-ID changes, not standard MOT IDSW or IDF1. Unmatched coasts count output instances, not unique ghost objects.

Replay F1 88.07/87.87/88.37/88.67/87.69%; ID changes 287/312/271/248/312; unmatched coasts 777/817/751/716/824. The earlier combined-cost improvement in IDs did not replicate on fresh seeds.

Paired stratified scene bootstrap: 2,000 draws, seed 5819041, resample 8 whole scenes with replacement within each of 10 regimes, keep all methods paired, percentile indices 50 and 1949. Conditional descriptive intervals only; no multiple-testing correction, no hardware/statistical population generalization. Fresh range-cost vs position delta F1 +0.540 pp, 95% percentile interval [+0.236,+0.861] pp; ID changes -16 [-38,+7]; unmatched coasts -57 [-90,-25]. Replay delta F1 +0.600 pp [+0.314,+0.890], ID changes -39 [-62,-16], coasts -61 [-93,-29]. Fresh combined minus range-cost F1 -0.292 pp [-0.637,+0.031], ID changes +32 [+7,+58]. Combined vs position F1 +0.248 pp [-0.091,+0.613]. These intervals describe finite simulator seed variation rather than calibrated sensor uncertainty; replay was already inspected. See JSON for all paired per-scene counts and intervals.

## Decision and next falsification

Range consistency rather than the Doppler innovation appears to account for the modest improvement in the prior combined cost, under this simulator and proxy candidate stream. Range-only cost is a candidate for end-to-end testing, NOT a new production default. Position-only remains the reference. Do not claim range alone can separate identity or stationary humans from clutter. Next integrate range-consistency partition scoring into the existing tensor-derived detector/tracker and test independently varied trajectories, layout, extended scatterers and unresolved passages. Keep range/Doppler occupancy and motion provenance distinct, no person labels inferred from isolated power peaks. No calibrated physical observations, measured resolution, SDR geometric fusion, trained model or real-time performance claim. Only temporal-fusion branch paths modified.
