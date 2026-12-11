# Convex frustum clipping as a quantitative perspective reference — 2026-12-11

![Actual synthetic reconstruction projection comparison](exact-frustum-audit.svg)

## Scope and input
Read main README, HANDOVER, all three docs and room10m experiment/render/results at main tree 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Reviewed previous track README, packet and adapter, perspective audit code/report/results at branch head f709ac55bf341d55f8eeeba8621eaed772f5ea7b. Continue existing branch without merge/rebase. Use 500 actual **synthetic radar reconstruction candidates** (87 xy columns) in frame.ndjson, Git blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, inherited simulation seed 93261. No independent new scene or random variables. No truth geometry or raw RF. The score is a heuristic weight, not a probability, opacity, radar power measurement, or density of physical matter. Uniform density inside each room-clipped cell is a visualization convention only.

## Method
Previous audit used midpoint samples in each pixel slope footprint, integrating axial depth Jacobian exactly along each ray. Its high-density reference still missed small pixel intersections and showed 2.36% per-cell L1 in the far view. Instead, intersect each axis-aligned box with the near plane and the four pinhole frustum planes, then with the four pixel slope halfspaces. Clip each convex face polygon by signed distances, reconstruct the cap from sorted unique intersection points, and sum absolute tetrahedral volumes from an interior centroid. Multiply clipped volume by score / clipped cell volume. This is analytic convex volume evaluation up to floating-point tolerance (1e-10 world-coordinate distance tolerance in this implementation, plane normals not all normalized); not an exact-arithmetic proof. Pixel bounds are obtained from the positive-depth clipped vertices. No far plane, occlusion, optical transfer, or screen-space blur. A ray can carry several disjoint cells; summation is intentional. Use 96 x 96 pixels, the previous three cameras and two added cases (cropped field of view and camera inside room with near plane). For comparison use the prior method's 16 x 16 midpoint sampling and the same depth Jacobian. Compare to separately clipped full-view volume, not global rescaling.

Analytic checks: full unit cube, half, tangent, outside, diagonal half, diagonal tetrahedron, tiny tetrahedron, 1e-6 sliver, and a known square frustum volume of 7/3. Check per-cell and total partition, nonnegativity, visible weight bounds and fully visible camera conservation. The numerical reference and full-view checks share the clipper; an independently implemented general polyhedron algorithm and additional adversarial geometries are still needed.

## Results
| View | Visible weight / 340.925 | Midpoint pixel L1 / visible | Midpoint cell L1 / visible | Missed positive pixels |
|---|---:|---:|---:|---:|
| Overhead | 340.925 | 0.0271% | 0.2455% | 0/442 |
| Near oblique | 340.925 | 0.0262% | 0.2663% | 5/681 |
| Far oblique | 340.925 | 0.3218% | 2.3623% | 2/69 |
| Cropped | 202.7205 | 0.00148% | 0.00369% | 27/6476 |
| Inside, near plane | 167.0468 | 0.00100% | 0.00773% | 0/5071 |

L1 is the sum of absolute differences divided by visible heuristic weight, not localization error or proportion of bad pixels. Positive pixel threshold 1e-12; a missed pixel is a positive analytic contribution with zero sampled contribution. These can be extremely small, not necessarily perceptible. All pixel totals agree with independently partitioned full-frustum clipping to within 2.59e-12 absolute weight; max cell partition difference 1.61e-14. Tiny negative excluded weight in near oblique (-1.14e-13) is rounding, not negative physical evidence. In cropped view 82 partially visible cells and 181 fully excluded; inside view 25 cells straddle the near plane (not necessarily visible), 36 partially visible and 244 fully excluded. Crop removes 40.54% of source weight, inside camera removes 51.00%; renormalizing these views to the full room would incorrectly inflate displayed weights. The previous far camera midpoint total was close to source (+0.0365%) despite 2.36% per-cell redistribution. Exact support reveals small nonzero footprints that fixed sampling misses. The SVG uses only computed arrays, first two panels share a scale per row and error panels have independent scales. No visual inspection in a renderer was performed.

## Reproduce
From repository root, Node.js 22 or compatible modern Node:
```sh
node research/scene-visualization/exact-frustum-audit.mjs --export > /tmp/exact-frustum-audit-results.json
```
On Windows choose a writable output path. Two executions of the exact core function on connector-fetched fixture produced byte-identical result JSON and SVG; 118,029 explicit assertions per run (mainly pixel contributions and per-cell partitions, not independent trials). Code, results, SVG blobs respectively 8a658678d15781a8c9449b7032c505141f275e4c, a92e753420284868055fb76210bf5a48a9f50191, bbec523c65b35c4ada618bb163db02ed0d6a64bf. The Node filesystem/hash wrapper was not independently executed: Node v22.16.0 installed, direct git ls-remote failed DNS for github.com. GitHub reported the pinned fixture blob. No runtime/serialization timing was measured here; this is a CPU reference, not a real-time renderer. The cropped and inside views involve more pixel/cell pairs than the far view, so adaptive methods must be tested separately.

## Integration decision
Keep exact room-clipped voxel data authoritative. Use this clipper as an offline quantitative GPU validation reference, not as the proposed production render loop. Show visible versus out-of-frustum evidence separately, never normalize a cropped projection to full room mass; don't convert missing or occluded display pixels into negative occupancy. Aesthetic optical rendering remains separate. Next compare a faster GPU-friendly or adaptive rasterization implementation against this reference across independently generated scenes and camera paths, then test on actual TouchDesigner. No new paper-based or hardware claims; actual radar protocol, calibration, physical scenes and TD execution remain outstanding. No SDR fusion, no public raw recordings and no RF transmission.
