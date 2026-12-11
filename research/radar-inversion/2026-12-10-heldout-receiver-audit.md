# Independent held-out receiver prediction — iteration 6, 2026-12-10

Synthetic only. Full leave-one-receiver-out fitting is now implemented. It sharply reduces false detections as an output gate, but misses too many targets under receiver loss/mismatch to recommend as the default. Keep the unfiltered pursuit and the simpler consistency score as competing baselines; use independent fold predictions for offline calibration/model falsification.

## Reproduce

```sh
node research/radar-inversion/heldout-receiver.mjs > /tmp/heldout-receiver.json
```

[Code](heldout-receiver.mjs), [complete results](heldout-receiver-results.json). Parent source blob b043b9322f3d986a6e966b55b4f348cd45589814 (cross-receiver-consistency.mjs); parent branch tip before iteration a985ae03d9fd114f74347ebd13920b5ac7003eb9. Main README, research plan, acquisition-calibration contract and room simulator reviewed. Executed exact JS calculations twice in the available JS runtime, substituting return for the final console output; the second run reproduced the saved full JSON exactly. Six inherited explicit algebra assertions, a held-out live-data perturbation check across five folds of one nominal scene (add 100 to every held-out bin; fitted atoms and peaks must remain identical), residual reconstruction, energy telescoping, coverage and count invariants passed. CLI itself not independently executed; no timing benchmark.

## Experimental design

12 new furniture/trajectory layouts, two frames each, six regimes (empty, changed empty, mixed, stationary, changed clutter, dropout), two replicas each, seeds 196531+173*regime_index+47*replicate. Each layout repeated under nominal or shifted-noise/geometry-mismatch conditions; 48 frame observations, 96 target instances, 48 stationary instances. Replica 0 uses the earlier four corner sensors + elevated wall midpoint; replica 1 places nominal sensors at (0,1,1.0), (9,0,1.3), (10,9,1.05), (1,10,1.35), (10,5,2.5) metres. All aim at (5,5,1.1). Two sensor geometries are not twelve independent sensor layouts. Retain prior additive-power extended scatterer simulator, randomized furniture, ghost surrogate, perturbations and independent 12-frame empty calibration. Noise shift regime also includes beam, pose, gain, range/Doppler and PSF mismatch; do not attribute its effects uniquely to noise.

Use 16x20 nominal tensors, 0.7 m gates and assumed 0.2 m/s/bin. Vendor protocol audit in README remains conditional on actual firmware; direct vendor URL was inaccessible during this iteration, so no new hardware verification. [DART, Huang et al., CVPR 2024](https://openaccess.thecvf.com/content/CVPR2024/papers/Huang_DART_Implicit_Doppler_Tomography_for_Radar_Novel_View_Synthesis_CVPR_2024_paper.pdf) primary indexed abstract/introduction and limitations rechecked: known moving radar trajectory and velocity, static scene, novel range-Doppler view prediction. The present fixed-sensor sparse inversion is not a DART reproduction. No new literature performance claim.

## Method

Each available receiver i is masked to null **before** backprojection, shortlist selection, velocity selection, pursuit and residual updates. Skip folds with fewer than three training receivers. Fit only remaining tensors and their corresponding independent empty backgrounds. For each selected atom, retain its grid location, velocity and nonnegative amplitude (not the displayed height centroid). Render the same nominal point-response kernel into the held-out receiver, without fitting amplitude, location or velocity to that receiver's live tensor. Its independent empty calibration is permitted for subtraction. Sequentially subtract the rendered atoms from the signed held-out residual; record per-atom signed reduction in squared error divided by .05^2. The nominal .05 noise scale is illustrative, not significance. Verify that reductions telescope to whole-tensor initial minus final energy. Negative reductions are retained. The fold fits overlap in training observations and are not independent statistical replicates.

Compare full-input raw peaks, height columns with notch, background columns without notch, unweighted pursuit-10, prior conditional consistency gate >=3, and two output-only fold gates. Associate each full-input candidate to the closest fold candidate within .75 m; fold eligible when nominal centroid geometry is visible to held-out receiver and >=3 remaining receivers. Count a supporting fold only when there is a nearby candidate and its independently predicted reduction >=4. Require >=2 eligible folds and >=60% supporting folds (rounded up). Also test retaining candidates with <2 eligible folds as unknown, rather than automatically dropping them. These thresholds were chosen as diagnostic values, not learned or calibrated. Association is nearest-neighbor and not one-to-one; full-input candidate selection still sees all sensors, so the resulting *gate* is not a fully independent detection evaluation. Only the fold fit and its tensor prediction are independent of that fold's held-out **live** tensor. This does not establish calibrated probabilities or true sensor health. Fold support is not synonymous with target visibility: wrong amplitude, extended scatterers and poor spatial observability can all cause disagreement.

## Results

| Method | Nominal TP/FP/FN at 1.25 m | Nominal F1 | Mismatch TP/FP/FN | Mismatch F1 |
|---|---:|---:|---:|---:|
| Raw | 13/179/35 | 10.8% | 10/182/38 | 8.3% |
| Height column, notch | 7/33/41 | 15.9% | 15/108/33 | 17.5% |
| Background column | 40/43/8 | 61.1% | 41/72/7 | 50.9% |
| Pursuit | 43/15/5 | 81.1% | 44/27/4 | 73.9% |
| Conditional consistency >=3 | 40/11/8 | 80.8% | 41/13/7 | 80.4% |
| Independent fold gate | 31/1/17 | 77.5% | 24/1/24 | 65.8% |
| Fold gate or unknown | 32/4/16 | 76.2% | 26/13/22 | 59.8% |

At .75 m nominal F1 pursuit/conditional/fold gate = 62.3/64.6/67.5%; mismatch = 60.5/66.7/57.5%. Across conditions at 1.25 m pursuit 87 TP, 42 FP, 9 FN; strict fold gate 55 TP, 2 FP, 41 FN. Precision 67.4% -> 96.5%, recall 90.6% -> 57.3%, F1 77.3% -> 71.9%. Conditional gate has 81 TP, 24 FP, 15 FN (80.6% F1). Strict fold gate loses stationary matches (43/48 -> 31/48) and is especially poor under single-node dropout/mismatch (11/12 -> 3/12 matches in mismatch). Allowing unknowns does not rescue overall recall. These are small paired synthetic counts; no uncertainty intervals or significance claims.

| Held-out full-tensor diagnostic | Nominal | Mismatch |
|---|---:|---:|
| Folds | 116 | 116 |
| Folds with strictly reduced energy | 72 | 60 |
| Folds selecting no atoms | 22 | 28 |
| Sum initial signed residual energy | 372.400 | 753.884 |
| Sum final energy | 272.175 | 616.675 |
| Relative summed energy reduction | 26.9% | 18.2% |
| Full-input candidates with <2 eligible folds | 4/58 | 14/71 |

Energy reduction is computed over all bins, including noise/clutter, and weighted naturally toward high-energy folds; not an independent localization error. Fold fits predicting held-out tensors may still describe moved objects or incorrect geometry.

## Decision and physical falsification

Do not deploy the fold gate as a hard filter. Preserve candidate evidence and coverage with explicit unknown status; use genuine held-out tensors to compare alternative calibrated forward models. Next test view-dependent scattering and amplitude mismatch explicitly, with a calibration-only per-sensor transfer response; compare full tensor predictive residual to simpler support/range-only criteria at fixed recall. Fit on independent reflector sweeps and validate on new positions/orientations, changed furniture, motion and dropout. No per-live-receiver fitted amplitude in the held-out evaluation. Benchmark expensive fold reconstruction offline before considering real-time use. Publish calibration ID, training receiver masks and held-out diagnostic separately from tracking confidence. No measured hardware, real-time throughput, coherent reconstruction, SDR fusion or calibrated probabilities. No main/other-track changes.
