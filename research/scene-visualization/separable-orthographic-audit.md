# Separable orthographic full-grid projection — 2026-12-11

## Motivation and scope

The previous float32 gather audit (branch head 0d9c08ef7f043dd06d53338edeeb7db1c490926d) required 0.592–4.620 s to construct a perspective cache for only 500 cells, and rejected new cell IDs. For fixed scientific top/front/side views, perspective is unnecessary. Use exact separable orthographic overlap across the entire 29 x 29 x 8 grid. This is a different camera model, not an acceleration claim for perspective rendering.

Reviewed current main README, HANDOVER, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, experiments/room10m.mjs, track README, preceding float32 and projection support audits. Source fixture frame.ndjson Git blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, 500 actual synthetic radar-only reconstruction candidates, seed 93261. No new anatomy, SDR constraint, physical measurements or calibrated occupancy. The stress cases with all 6728 IDs or previously unseen boundary IDs are arithmetic tests, not new reconstruction outputs.

## Method

Represent grid and room extents in integer millimeters (350 mm nominal cell spacing, room 10000 x 10000 x 2800 mm). Clip edge cells to room, then intersect rational pixel intervals using integer numerators so exact boundary contact has zero measure. For each of the two screen axes, store the fractional 1-D overlap per cell. Sum the integer milliscoring values along the omitted axis before multiplication by the two overlap fractions. This exactly integrates the uniform-within-clipped-cell display convention in the axis-aligned orthographic case; no occlusion, Gaussian shape, smoothing, or depth restriction. Do not normalize cropped mass.

A second image counts the number of exported candidates intersecting each pixel, including known-zero candidates. The count is not independent sensor support, a confidence measure, occupied depth, or probability. Zero count means no exported candidate intersects that pixel, not verified empty space. Retain the authoritative 3-D active mask and original snapshot, since projection cannot recover depth provenance. A projected positive pixel may contain unknown space.

The test compares the separable implementation with a direct candidate-by-candidate per-pixel overlap reference (same rational interval equations, but independent of table construction and depth aggregation) and independent whole-crop intersection mass calculation. Five views and fourteen input variants per view: original, reversed order, absent, known zero, boundary IDs, full-grid stress, eight random subsets/rescores (seed 521913). The numerical agreement is not independent validation of physical geometry.

## Results

Two executions of the exact core gave identical deterministic results, 1,119,601 checks each. Zero missing or extra strictly positive pixels, zero count disagreements and zero positive pixels without candidate intersections. Worst relative L1 difference 2.72e-16; maximum absolute crop-mass error 4.51e-11 score units, across all variants. All strictly positive fixture pixels survive float32 conversion. Full views integrate 340.925 score units; cropped top integrates 257.438697 and edge zoom 1.334286. This is numerical evidence-weight conservation, not localization accuracy.

| View | Resolution | Full-grid 1-D table bytes | Mean table build (ms) | Mean projection (ms) | Mean binary materialization (ms) |
|---|---:|---:|---:|---:|---:|
| Top | 96 x 96 | 2700 | 0.488–0.496 | 0.574–0.652 | 1.108–1.112 |
| Front | 96 x 64 | 2026 | 0.294–0.304 | 1.150–1.180 | 0.728–0.808 |
| Side padded | 97 x 61 | 1986 | 0.290–0.302 | 0.728–0.786 | 0.700–0.770 |
| Top crop | 127 x 89 | 2750 | 0.548–0.558 | 0.858–0.866 | 1.324–1.366 |
| Edge zoom | 101 x 73 | 1746 | 0.314–0.328 | 1.280–1.326 | 0.878–0.912 |

500 iterations per batch, two connector V8 runs, coarse Date.now clock. Projection includes validation, allocation, aggregation and summing image checksum. Build includes fresh tables. Binary materialization separately writes each precomputed pixel as little-endian float32 weight and uint16 count (6 bytes/pixel), including allocation and count checksum. Table bytes exclude input, scratch arrays, output, JS objects and GPU copies. Dense binary output is 35–68 kB for these views, larger than the sparse candidate packet; prefer local rendering from the authoritative packet, not streaming dense images. No throughput inference for RF, network, GPU or TD. This is not an apples-to-apples speed comparison with the previous perspective cache.

## Reproduce

From repository root, Node.js 22:

```sh
node research/scene-visualization/separable-orthographic-audit.mjs > orthographic-local.json
```

Source blob e9e90b6ee159b43ea235104be3076ea0aee6220e; results blob cbf690853bbbd4ec7690105fd96862c24b4dbccd. The exact core was run twice on connector-fetched fixture; wrapper uses performance.now and verifies source fixture Git blob SHA-1. Local Node 22.16.0 available but git ls-remote failed DNS for github.com. Independent CLI and shader execution not performed. No new paper-based or vendor-specific claim; derivation uses elementary rectangle overlap.

## Integration decision

Offer exact top/front/side scientific views as a low-complexity fallback for dynamic candidate support and camera crop/zoom, instead of building expensive perspective coefficient caches for every view. Preserve separate source identity, frame-age guards and measured/inferred labels. Arbitrary rotation, perspective, depth-limited slices, continuous subvoxel weights (this implementation assumes integer milliscoring), color mapping and real TouchDesigner cook/display are untested. The dense all-grid case is arithmetic stress only. Before live use, test actual output readback, orientation, sensor timestamps, calibration and render latency independently. No RF transmission or private data.
