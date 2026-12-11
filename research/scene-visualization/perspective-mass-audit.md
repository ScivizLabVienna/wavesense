# Perspective projection: conserve candidate weight, not apparent brightness — 2026-12-11

![Actual synthetic candidate projection](perspective-mass-audit.svg)

## Scope and input
Main README, research plan, handover, room10m experiment and results reviewed at main head 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Existing track README, projection-support audit and atom attribution reviewed before extending. Track diverged from main (51 ahead, 2 behind before this increment); no merge or rebase. Input is the previous 500 exported candidate voxels in 87 xy columns (frame.ndjson Git blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, inherited seed 93261). Same synthetic radar-only scene as the previous orthographic audit. No truth positions, new geometry, physical measurements, SDR fusion, occupancy probabilities or new random inputs.

## Method
For an orthonormal camera basis (n,u,v), use slope coordinates (s_x,s_y) and axial depth t:
`p = eye + t*(n + s_x*u + s_y*v)`. The absolute volume Jacobian is t^2, so the volume of a ray bundle between axial slab intersections a,b per unit slope area is (b^3-a^3)/3. For each voxel use uniform heuristic weight density = score / clipped cell volume. Sum pixel-footprint midpoint quadrature of the exact axial integral. This is a conservative-in-the-continuum projection of weight, **not** optical radiance, a physical scattering model, posterior occupancy or alpha compositing. A line integral is a legitimate different observable; it should not be mislabeled as integrated candidate weight.

Compare (1) exact axial Jacobian with 4,8,16 samples per pixel axis, (2) Euclidean ray-length integration globally normalized to source weight, (3) approximate per-cell axial center-depth-squared weighting, also globally normalized. All methods use the same slab intersections and source support; no occlusion or screen filter. Fixed 96x96 slope grid; three explicit cameras in results JSON. Verify full projected candidate bounding rectangles lie in view and all corners have positive axial depth. World cells clipped to nominal 10 x 10 x 2.8 m. The 16x16 reference is itself finite quadrature, not exact pixel volume.

## Results
| View | Normalized line integral pixel L1 / total | Center-depth-squared pixel L1 / total | 16x16 reference per-cell L1 / total | 8x8 vs 16x16 pixel L1 / total |
|---|---:|---:|---:|---:|
| Overhead | 8.106% | 0.0956% | 0.2455% | 0.1033% |
| Near oblique | 48.240% | 0.2146% | 0.2663% | 0.1263% |
| Far oblique | 14.650% | 0.0142% | 2.3623% | 1.0315% |

L1 is sum of absolute differences divided by total weight, not fraction of incorrect pixels. Total source weight 340.925. Reference aggregate mass errors: +0.00359%, +0.00245%, +0.03646%. In near-oblique view, individual globally normalized line-integral contributions differ from original cell weights by -56.4% to +191.8%, despite exact global normalization and identical positive sampled support. This is a representation distortion, not localization error. Far camera compresses support into just 67 pixels and finite sampling produces 2.36% per-cell L1 even though aggregate mass nearly agrees; total conservation is insufficient as a validation metric. Center-depth approximation's small pixel error is relative to same sampled reference and does not resolve quadrature error. Do not select sample count solely on aggregate mass.

The SVG is derived directly from the near-camera arrays, no generated anatomy. First three panels share a color scale; signed difference panel has its own magnitude scale. Unknown remains unknown.

## Reproduce
From repository root, Node.js:
```sh
node research/scene-visualization/perspective-mass-audit.mjs --export > /tmp/perspective-mass-audit-results.json
```
On Windows select a writable local output path. The core function was executed twice on connector-fetched fixture with identical JSON and SVG and 41,703 explicit assertions per run (mostly geometry/bounds checks). The source is generated from that exact executed function plus a Node filesystem/hash/export wrapper. Code blob 008a498649f08dff80ca36408e3dd7fec38a9678; results blob f9ccfe78218dd4165e908fbcb7f426a8fa356c89; SVG blob 86fd15d61eb873e916895ff14145ad3436caada2. Node v22.16.0 is installed but direct git ls-remote failed DNS resolution for github.com, so the standalone CLI and SHA wrapper were not independently executed; GitHub reported matching pinned fixture blob. SVG visual rendering untested. No new paper-based or hardware claims. Analytic slab cases and frustum formula arithmetic checked; no independent exact clipped-polyhedron pixel integration yet. No measured GPU, CPU throughput, serialization, or live acquisition timing for this increment.

## Integration decision
Quantitative TouchDesigner perspective view must use weight-per-pixel from a volume Jacobian-aware reference or a validated equivalent, rather than globally normalized brightness or alpha. Retain the voxel values/provenance as authoritative; aesthetic mode may use ordinary optical rendering with explicit labeling. For an efficient GPU prototype, per-cell center-depth correction is a candidate only after measuring subpixel convergence, clipping, near-plane and camera-in-room cases. Next test adaptive pixel subdivision or exact frustum/box clipping, then compare actual TD GPU output against the CPU reference. Existing evidence expiry and frame identity guards remain untouched. No hardware access, no verified vendor debug protocol, no public raw recordings and no RF transmission.
