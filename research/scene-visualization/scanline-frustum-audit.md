# Strip reuse for conservative perspective projection — 2026-12-11

## Inputs and scope
Read main README, HANDOVER, three docs, room10m experiment/render and results at main commit 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Reviewed branch README, exact-frustum code, report and results at prior head 5e89a9ddd910a24e51f5e35754a80fb5e47cf8d2. Same actual synthetic reconstruction candidates: frame.ndjson Git blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, 500 cells, inherited seed 93261. No independent scene or new random input. Uniform within-cell density and heuristic weights, not calibrated occupancy, RF power or physical geometry.

## Hypothesis
Avoid repeated clipping by intersecting the cell's visible polyhedron with each screen strip once, then clip within that strip for individual pixels. Choose the shorter projected rectangle axis for the outer loop, including the reference's one-pixel bounding margin. Compare with four-plane clipping of the same visible polyhedron independently for every candidate pixel. Both use the previous convex clipper (source blob 8a658678d15781a8c9449b7032c505141f275e4c). The new method is a numerical refactoring, not an independent proof of the clipper. Verify every cell/pixel weight, total visible partition, and support above 1e-12. Counters include clip calls (even empty input), signed-distance evaluations inside the clipper and edge intersections. Common full-frustum clipping, bounding-box setup, volume calculation, validation and allocation costs are not represented in those counters; no timing claim. The test deliberately computes both methods and stores a local reference array, not a production implementation.

## Results
| View | Pixels per side | Fewer clip calls | Fewer signed-distance evaluations | Fewer intersections | Per-cell/pixel relative L1 |
|---|---:|---:|---:|---:|---:|
| overhead | 96 | 61.4% | 51.0% | 50.8% | 1.56e-16 |
| oblique-near | 96 | 61.4% | 52.3% | 52.5% | 4.41e-16 |
| oblique-far | 96 | 67.0% | 52.5% | 49.0% | 8.23e-17 |
| cropped | 96 | 54.1% | 50.7% | 50.8% | 3.75e-16 |
| inside-near-plane | 96 | 55.4% | 52.0% | 51.5% | 2.31e-16 |
| oblique-far | 192 | 63.4% | 50.3% | 49.2% | 2.68e-16 |
| cropped | 192 | 52.4% | 51.0% | 51.2% | 5.44e-16 |
| inside-near-plane | 192 | 53.2% | 51.6% | 51.4% | 4.47e-16 |

All comparisons passed 381,841 assertions per execution; two executions produced identical JSON. Zero support disagreements at the declared threshold. Relative L1 sums absolute per-cell pixel differences divided by visible heuristic weight; it is not localization or pixel position error. See JSON for exact counts. Negative reductions (if any) indicate more operations. This is a workload proxy, not a measured speedup; GPU parallelism, memory traffic, output resolution and polyhedron volume calculation could dominate. Both methods inherit finite-precision clipping tolerances and the same uniform-density convention. Higher resolution stress tests reuse the same scene and camera configurations.

## Reproduce
From repository root, Node.js 22 or compatible modern Node:
```sh
node research/scene-visualization/scanline-frustum-audit.mjs > scanline-results.json
```
The exact core function was executed twice on connector-fetched fixture in a V8 JavaScript runtime. The Node filesystem/hash wrapper was not independently executed; GitHub reported the expected fixture blob. No hardware capture, SDR fusion, TouchDesigner, GPU or wall-clock performance test. No new paper-based claim; this is a geometric algorithm refactoring.

## Decision
Retain the original direct clipper as the reference and strip reuse as a candidate CPU optimization. Compare real compute time separately from serialization and sensor acquisition before selecting it. Do not equate any operation reduction with live frame rate. Keep authoritative voxel candidates and excluded weight unchanged; no screen-space smoothing or invented shapes. A production GPU implementation, additional independent scenes, hardware calibration, actual debug protocol verification and TouchDesigner tests remain outstanding.
