# Native-column viewport resampling — 2026-12-11

## Motivation and scope

The previous evidence-pyramid audit conserves extensive channels when coarsening, but it does not license reconstructing finer spatial evidence from coarse texels. This increment uses the original voxel-aligned projected columns as a sufficient representation for arbitrary axis-aligned orthographic viewport resampling **under the existing uniform-within-cell model and a fixed depth slab**. No new RF inference, measured data or anatomical prior.

Reviewed current main README, HANDOVER, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, experiments/room10m.mjs and its results; own scene README, evidence-pyramid code/report, Gaussian support, fresh-stream and scanout-binding reports. No new literature or hardware claim. Fresh reads of Derivative GLSL TOP and TOP Common Page documentation failed; no GPU implementation claim. The actual radar 16x20 tensor protocol and ~0.7 m gates remain unverified. No SDR contribution or transmission.

## Method

Use the original 500 exported synthetic candidate cells, fixture Git blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, inherited simulation seed 93261. Unknown cells are not free space, and the score is not a calibrated probability. Use actual clipped room cell bounds, including the final 200 mm horizontal cells. For each native column, integrate the four extensive channels (heuristic mass, exported support volume, explicit-zero volume, in-room domain volume) through the chosen depth slab. Rebin each channel by the fraction of native column footprint overlapping a destination pixel. This is exact for the stated model because the projected density is constant across the native footprint. A new slab needs a new native reduction. No global crop normalization. Ratios must be derived after rebinning.

Compare against direct 3D cell/pixel overlap and two deliberately lossy baselines: aggregate native columns 2x2 or 4x4, then redistribute their extensive channels uniformly over the larger footprint. The baselines preserve full-room totals but cannot preserve sub-column spatial support. They are illustrative algorithms, not claims about a specific GPU's texture filtering. They handle uneven edge dimensions correctly; the distortion is from loss of spatial information, not discarded edges.

## Reproduce

From repository root on the research/scene-visualization branch:

```sh
node research/scene-visualization/native-viewport-audit.mjs > native-viewport-local.json
```

Source blob 06a8a95dc08b6a1e484aa3b5b94f7fd15d8f61cc; result blob 01ebadb4e95366f9d22e22afa560afcd9c86deed. Two direct executions of the source function in a JS isolate with the connector-fetched fixture yielded identical deterministic results. Connector readback confirms source and results are present. Node CLI wrapper and Git blob hashing were not independently executed in this run. No dependency beyond Node built-ins. Stress seed 821411. Three axis views x five variants (fixture, absent, explicit-zero, weak sparse and arithmetic full-grid stress) x five slabs (full, interior, 2 mm crossing, 1 mm boundary, outside) x eight viewports (full, padded, cropped, deep zoom, room edge, three seeded random) = 600 cases. Reference directly integrates 3D overlap rather than first collapsing into columns; both share the same model assumptions.

## Results

3,668,417 explicit assertions per execution; maximum absolute per-pixel difference 4.45e-15, maximum total difference 9.10e-13 (score units or m³ as appropriate). Zero positive-channel support mismatches and zero positive values lost by little-endian float32 serialization in these cases. No claims about arbitrary float32 underflow, actual sensor accuracy or GPU.

Full-depth full-room viewport (61 x 37), existing synthetic scene:

| View | Coarse 2x unsupported mass fraction | Coarse 4x unsupported mass fraction | Coarse 4x relative L1 distortion |
|---|---:|---:|---:|
| Top | 7.99% | 42.00% | 106.24% |
| Front | 3.28% | 8.55% | 35.81% |
| Side | 1.36% | 33.44% | 76.79% |

Unsupported mass here means redistributed evidence in destination pixels with exactly zero reference mass, not necessarily physically empty locations. Relative L1 is sum absolute pixel differences / reference total; it can exceed 100% despite total conservation. Native-column method has zero unsupported mass. In the top view deep zoom (41–46% horizontal, 36–44% vertical bounds), true mass 2.19865 becomes 2.73576 with 2x coarse approximation and 1.51717 with 4x. This shows why even full-room conservation cannot justify cropped quantitative images from coarse maps.

## Isolated software timings

120 iterations after 15 warmups, 96 x 96 padded viewport, existing fixture, full depth, two isolate runs with coarse Date.now timing. The direct reference deliberately scans all pixel intervals per cell; it is not the previously optimized separable reference and no production speedup is implied.

| View | Native slab ms | Rebin ms | Direct reference ms | Pack ms |
|---|---:|---:|---:|---:|
| Top | 0.242–0.250 | 8.725–8.900 | 38.217–38.675 | 2.717–2.825 |
| Front | 0.183–0.192 | 6.475–6.742 | 86.533–86.542 | 2.733–2.742 |
| Side | 0.192 | 6.492–6.933 | 86.233–87.258 | 2.725–2.792 |

Channel-only float64 native storage: 26,912 B top, 7,424 B front/side. Destination float32 payload 147,456 B excluding metadata; no transport measurement. Timings include allocations (rebin rebuilds overlap lists each call); excludes acquisition, rendering, network, GPU, TD, and does not establish a live frame rate. A fixed viewport could cache overlap lists but was not tested here.

## Decision and next gate

Keep the native-column slab for arbitrary quantitative zoom/pan; use coarse levels only as explicitly coarse measurements over their actual footprints, never as fine support. Rebin from native columns rather than upsample a coarse texture. This is still only an axis-aligned orthographic reference, not oblique projection, calibrated geometry, a live probability field, or validated TouchDesigner integration. Couple slab and viewport output to immutable source identity and original evidence expiry; no refresh on zoom. GPU implementation, hardware calibration, actual display and protocol remain untested. No changes outside the scene branch.
