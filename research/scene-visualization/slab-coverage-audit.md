# Depth-slab projection and exported-support volume — 2026-12-11

![Actual synthetic slab projections](slab-coverage-audit.svg)

## Question

A binary positive projection does not say how much of a pixel's viewing prism is represented by exported candidates. Extend the preceding full-grid orthographic audit (document commit 5f21f97f38642f5540cea29e25ab64a205808949) to report both integrated heuristic score and the fraction of the in-room pixel prism intersecting exported cells, including explicitly zero-scored cells. Depth slicing uses exact overlap with chosen slab boundaries rather than selecting voxel centers.

Reviewed current main README, research/acquisition/experiment-log docs, room10m experiment, relevant HANDOVER passages, track README and prior projection/float32/separable audits. Source: existing 500 synthetic radar-only candidates from frame.ndjson Git blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, inherited simulation seed 93261. No new paper claim or hardware observation; elementary box intersection only. The 16 x 20 range-Doppler tensor and 0.7 m gates remain protocol hypotheses.

## Method and definitions

For every pixel and requested depth interval, let D be the volume of the pixel prism inside the nominal room, V the intersection volume with the disjoint exported voxel boxes, and Z the subset of V belonging to explicitly zero-scored candidates. Scores are uniformly distributed within each room-clipped cell as in previous audits. M is the sum of each score times its intersection volume divided by its clipped cell volume. Report M, V/D, Z/D and D / total pixel prism volume separately; when D=0 use zero as a numeric placeholder for the ratios and mark outside-room via the domain channel. D-V is **unlisted/unknown**, not known empty. V is exported-candidate coverage, not calibrated occupancy, sensor coverage, independent observations, or physical object volume. Z is exported zero score, not measured free space. Retain the original 3D candidate list and provenance: the projection is lossy.

Grid geometry uses exact integer millimetre endpoint comparisons and converts overlap lengths to metres before accumulation. Collapse candidates along the omitted axis by clipped slab depth, then scatter via cached 1-D overlaps. Compare against direct candidate-by-pixel intersection with the same interval primitive but no depth grouping or cached table, plus analytic crop-total intersections. Four non-grid-aligned slabs partition each full depth interval. Three view configurations (top, padded front, cropped side) x five variants (actual fixture, absent, known-zero, full-grid arithmetic stress, seeded subset/rescore stress 519231) x five depth intervals = 75 comparisons. Variants are not independent physical scenes.

## Results

884,239 checks per execution; two precommit V8 core runs and a third from committed source produced identical deterministic metrics and SVG. Worst relative L1 (normalizer max(1, total)) 3.08e-16 for score and 6.53e-16 for volume. Maximum per-pixel full-vs-slab-sum error 1.34e-15 score units and 1.39e-16 m^3. Full-grid stress covers every in-room prism; explicit zero and absent support remain distinct. All tests passed after changing an overly strict absolute mm^3 aggregate tolerance in the initial uncommitted attempt to metre units and explicit tolerances.

| Full-depth view | Positive pixels | Positive with partial support | Positive with <=25% support |
|---|---:|---:|---:|
| Top | 497 | 341 | 180 |
| Padded front | 1565 | 1565 | 1565 |
| Cropped side | 1341 | 1341 | 1060 |

The full fixture represents 21.382375 m^3 of exported cell volume in the 280 m^3 nominal room (7.64%), and 340.925 integrated heuristic score units. This is purely a property of the top-500 exported synthetic candidates, **not an estimate of room occupancy or physical coverage**. In the front view every positive pixel represents at most one quarter of its in-room depth prism. A bright positive projection can therefore conceal mostly unknown volume. The 8021–10300 mm front-depth slab contains no exported candidates, which is not an empty-room finding. Cropped views are not renormalized.

## Isolated software timing and serialization

200 iterations per batch, two connector V8 runs, coarse Date.now. Projection includes validation, arrays, domain calculation, aggregation and checksums; overlap tables are precomputed. Separate binary materialization writes four little-endian float32 channels per pixel (score, coverage ratio, zero-score ratio, domain ratio). No decode/readback verification or transport metadata in this illustrative layout.

| View | Mean projection | Mean materialization | Dense bytes |
|---|---:|---:|---:|
| Top | 2.48–2.56 ms | 1.055–1.145 ms | 57600 |
| Padded front | 2.39–2.485 ms | 0.645–0.790 ms | 36112 |
| Cropped side | 2.18–2.215 ms | 0.610 ms | 34768 |

These are isolated software timings, not GPU, network, TD, or sensor throughput. The higher cost than the previous orthographic audit includes additional outputs/domain computations; not an apples-to-apples benchmark. Dense images exceed sparse candidate payload size. Keep rendering local.

## Reproduce

From repository root, Node.js 22:

```sh
node research/scene-visualization/slab-coverage-audit.mjs --export > slab-coverage-local.json
```

CLI wrapper checks fixture Git blob SHA-1, uses performance.now, writes the SVG derived only from numerical data. The committed exact core was re-executed and matched committed results and SVG. CLI wrapper itself was not independently run. Code blob 6fb15af22a2bb9b8490351cac65ffc144830389a; results blob d7ee6f944a54b4f1e60477c56b4aa845fd68c450; SVG blob 79ccd3ec25364d128773daa67c4713932141f311. No new sources required for arithmetic; previous vendor/primary-paper references remain in track docs.

## Integration decision

Add quantitative depth-slab and coverage views alongside the existing score projection. Do not equate positive pixels with fully supported depth, convert coverage into opacity without explicit semantics, or use coverage as confidence. In TouchDesigner retain separate float channels and an explicit unknown overlay with immutable scene identity and expiry; test readback, orientation, display and latency separately. Coverage-ratio channels require their in-room denominator to aggregate slices correctly: add volumes before dividing, never simply average ratios. Axis-aligned orthographic only; uniform within-cell display assumption, one synthetic scene, no calibrated probabilities or live packet integration. Actual TD/GPU validation and physical capture remain outstanding. No private recordings, no RF transmission, no main modifications.
