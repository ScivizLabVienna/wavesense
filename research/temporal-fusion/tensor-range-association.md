# Tensor-derived range association — 2026-12-11

## Reproduction

From the repository root on research/temporal-fusion, Node.js 22 or compatible (Object.groupBy):

```sh
node research/temporal-fusion/tensor-range-association.mjs > /tmp/tensor-range-association-results.json
diff -u research/temporal-fusion/tensor-range-association-results.json /tmp/tensor-range-association-results.json
```

Source commit 7d8cd9708d0e42fd2ab49b292908027a85f3bb77; results commit cf4d0d063a2f0747cc22cd1113949024806219e6. Derived from joint-cost-ablation.mjs blob 9c4a1ba3f2125029c4658705b86421726ec24eb7 and the pursuit concept in background-pursuit-tracking.mjs blob e593aebc6a5dc6c43706bbbe85ce9c852f98cc65. Reviewed main README, HANDOVER, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, room10m and temporal diagnostic, track README and branch head a84a0f828dc20867b55a478ea5fb5083a48d92ec and previous ablation source. Three full numerical executions in V8 (two before commit and one on fetched committed source; console output replaced by return) produced byte-equivalent serialized results. Committed results fetched and parsed. Independent Node CLI execution not performed. No measured latency.

Primary sources checked December 11: [Waveshare HMMD Debug Mode](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) specifies Doppler-major 20 × 16 × 4-byte squared-amplitude payload with four-byte header and tail. Simulated arrays remain range-major internally; actual firmware bin mapping, timing, power scaling and calibration are not verified physically. [Mallat and Zhang, Matching Pursuits with Time-Frequency Dictionaries (1993)](https://www.di.ens.fr/~mallat/papiers/MallatPursuit93.pdf), DOI 10.1109/78.258082, supplies the general greedy residual-projection principle; our positive range-profile dictionary is a new simple adaptation, not the paper's time-frequency implementation. No SDR inputs or transmissions.

## What changed

Replace truth-perturbed position candidates with candidates derived solely from the five synthetic 16 × 20 tensors. Collapse Doppler by summing power across bins, subtract the mean of 12 independently simulated empty-reference frames per sensor, then greedily fit positive scalar range-profile atoms on a 0.5 m planar grid. Atom widths 0.68 bins; nominal range gain (5/max(3,r))², 10 m cutoff. At least three receiver supports, per-receiver normalized projection >0.15, positive amplitude >=0.18, residual reduction square root >=0.65, 0.8 m xy suppression and at most four candidates. Signed residuals are retained after subtraction; energy reduction identity checked for each accepted atom. The detector uses no target count, positions, IDs, velocities, future frames or truth-derived candidate coordinates. Fixed nominal surveyed synthetic sensor positions and reference gates are assumed available. The grid step and matching radius are not measurement resolution. This detector is a planar collapsed-range variant, not the earlier full 3D range-Doppler pursuit.

Same previous three-reference calibration and joint partition cost, tracker updates, gating, maximum-cardinality matching and confirmation/coasting, with position-only, joint combined and joint range-cost-only variants; all share the exact same detections and packets. Peak alternatives still extracted from raw tensors, including reference peaks; fresh calibration age <=0.26 s for joint assignment. The range-cost term is correlated with the detector position cost (both derived from the same data), not independent likelihood evidence; heuristic weight unchanged. Range-cost-only does not imply Doppler-independent calibration or peak extraction. Legacy claims and staleUsed counters are inherited but no longer instrument the joint path (zero counters are not evidence of no stale use); the actual joint path retains explicit age rejection. No Doppler measurement update.

60 new scenes, six per regime, 48 epochs each at nominal 0.25 s; seed = 7612399 + 10007*modeIndex + 137*rep. Per-scene sensor coordinates jittered within +/-0.25 m of nominal (clipped to room); path rotations +/-0.275 rad and speed scales 0.85–1.10. Three extended scatterers per target, random reflection surrogate, positive power noise, asynchronous acquisition age 25–185 ms, random sensor loss, full outage, reference contamination, reference disappearance and changed clutter. 12,422 observation tensors plus 3,600 independent baseline tensors; 70,720 explicit successful assertions per numerical execution. Target truth generated at each acquisition time; detector does not deskew the observations, but joint predicted-state range terms use packet age. Evaluation at epoch time, 0.75 m xy one-to-one maximum-cardinality matching. Fresh seeds, modest trajectory/placement changes, same regime families, not independent physical or full spatial holdout.

## Results

| Method | TP / FP / FN | Precision | Recall | F1 | ID changes | Fragments | Unmatched coasts |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Untracked detections | 3839 / 898 / 1057 | 81.04% | 78.41% | 79.70% | n/a | n/a | n/a |
| Position only | 4139 / 1120 / 757 | 78.70% | 84.54% | 81.52% | 147 | 133 | 655 |
| Joint combined | 4145 / 1085 / 751 | 79.25% | 84.66% | 81.87% | 139 | 130 | 636 |
| Joint range cost | 4140 / 1079 / 756 | 79.33% | 84.56% | 81.86% | 136 | 132 | 630 |

All three trackers match 282/288 stationary and 36/144 complete-dropout instances (predictions, not measurements); all produce 86 false outputs in empty/changed-clutter scenes. Parallel targets match 435/576 across methods, weak crossings 441/576 (position) and 442/576 (both joint). Range cost reduces crossing ID changes 23 to 21, but no gain in parallel or dropout IDs. 763/1120 baseline false outputs arise in oneOverlap/twoOverlap regimes; corresponding range-only figure 736/1079. Reference contamination therefore remains a dominant failure. Matched-only velocity RMSE 0.395 / 0.385 / 0.389 m/s respectively. False outputs are instances, not unique ghost objects; ID changes are gap-inclusive matched-ID changes, not standard MOT IDSW/IDF1.

Paired stratified bootstrap, 2,000 draws, seed 5819041, resample six entire scenes within each of ten regimes. Joint range vs position F1 +0.342 percentage points [0.114,0.623], ID changes -11 [-19,-4], unmatched coasts -25 [-49,-7]; combined vs position F1 +0.352 pp [0.097,0.654]. Combined minus range F1 +0.010 pp [-0.062,0.083]. Descriptive 95% percentile intervals conditional on simulator, no multiple-testing correction. No meaningful F1 separation between the two joint methods.

## Decision and next falsification

Joint range association retains a small advantage when noisy oracle-proxy candidate generation is eliminated. Advance range-only cost for further comparisons, not production selection. The detector dominates failures under reference contamination; first isolate reference-return masking/robust background subtraction before learned models, and compare against existing full 3D pursuit and an observation-opportunity-aware coast policy on paired inputs. Untracked detections have higher precision, lower recall; tracking adds false coasts. Preserve stationary evidence separately from semantic human classification. This experiment uses synthetic reference reflectors, known simulated geometry, no angular beam model, limited scattering diversity, no coherent multipath, no unknown furniture background except changed-clutter control, simple planar constant-velocity tracking and no SDR. Detector thresholds are heuristic, not calibrated; no live data, hardware resolution, throughput, or 3D performance claim. Only temporal-fusion branch paths modified.
