# Fixed-camera projection cache — 2026-12-11

## Question

Can a stationary visualization camera reuse geometric projection coefficients when candidate weights or support change, without changing quantitative evidence? This is a fixed virtual camera experiment, not a sensor calibration or live tracking result.

Read current main README, research/acquisition/experiment-log docs, room10m experiment, and the track's README, atom-attribution and scanline/exact-frustum increments before implementation. The fixture is the actual exported 500 synthetic radar reconstruction candidates (87 columns), blob `7616ec27b85c8f5e34aa94b3acbbf8057332ead0`, inherited seed 93261. No physical radar, SDR contribution, raw recordings, calibrated occupancy or invented anatomy. Grid spacing 0.35 m is not spatial resolution.

## Method

For a fixed camera, each cell's fraction in each pixel frustum is the clipped intersection volume divided by its room-clipped volume. Store only positive coefficients with uint32 pixel indices and float64 fractions. Pixel weight is the sum of current cell scores multiplied by these fractions. The reference builds coefficients using direct four-plane clipping per pixel; the candidate uses row-strip reuse. Both share the same convex clipper from scanline-frustum-audit.mjs (blob `41ccaa1e42f8df2e4dff1525aa7110a911e4d536`); this is not independent validation of physical geometry or of that clipper.

Cache geometry only, never scores, timestamps, or pixels from a previous snapshot. Each render allocates a zeroed image and applies only current support. Removed or omitted candidates contribute no exported weight, not evidence of free space. Empty exported support yields zero weight, not an empty-room conclusion. A miss is either computed from the actual cell geometry or rejected explicitly if building is disallowed. Neither cache nor scores grant an evidence lease; existing freshness/scanout binding remains mandatory. A changed eye, aim, up, extent, near plane, or resolution must use a different cache. Room, grid and density semantics are also part of the key; this harness fixes them rather than allowing arbitrary inputs. An initial implementation captured output dimensions by reference; corrected to snapshot the camera and added a mutation regression test.

## Deterministic results

96 x 96 output, three cameras, seven variants per camera: half support, full support (new-to-cache actual fixture cells), removal, seeded rescoring, reverse order, empty, restored. Score stress seed 529173. Rescoring and support mutations are synthetic stress cases, not additional reconstruction scenes. Reference and cached output are compared in float64. 256,541 successful assertions per final execution, two final executions identical in deterministic metrics (timing intentionally excluded). Earlier two executions before the camera mutation fix had the same numerical projection metrics.

| Camera | Sparse coefficients | Typed coefficient payload | Largest frame pixel L1 error | Positive-pixel disagreement |
|---|---:|---:|---:|---:|
| Overhead | 4,037 | 48,444 B | 4.16e-14 | 0 |
| Cropped | 31,935 | 383,220 B | 2.02e-13 | 0 |
| Inside | 23,288 | 279,456 B | 4.90e-14 | 0 |

Positive support threshold 1e-12; no positive-pixel disagreements. Maximum absolute mass partition error 2.45e-12. All eighteen camera changes rejected; three additional snapshot-mutation regressions passed. The dense comparison is 36,864,000 bytes for 500 x 9,216 float64 coefficients; sparse payload excludes map/object/array overhead. Cache key count is bounded by the fixed grid (6,728), but a byte ceiling, eviction, arbitrary-camera validation, concurrency and a production-safe private cache interface are not implemented. The harness exposes rows for inspection and tests. No worst-case memory claim.

## Separate compute and serialization timing

Two V8 connector-runtime executions, coarse Date.now batch clock, 300 warm full-support renders per camera after 20 warmups, excluding sensor and network. Render includes validation, allocation, accumulation and checksum; no GPU or TouchDesigner. Serialization is JSON.stringify on a prebuilt array (excludes typed-array conversion), not the existing sparse TCP wire protocol.

| Camera | Direct build | Cold lazy render (two 250-cell batches) | Warm render mean | JSON serialization mean |
|---|---:|---:|---:|---:|
| Overhead | 1.077–1.089 s | 0.592–0.599 s | 0.723–0.733 ms | 0.073 ms |
| Cropped | 8.181–8.564 s | 4.414–4.515 s | 3.013–3.037 ms | 0.273–0.283 ms |
| Inside | 5.869–6.256 s | 3.088–3.153 s | 2.273–2.297 ms | 0.220–0.223 ms |

The direct build measures direct geometric coefficient construction with its validation, not a renderer FPS baseline. Cold render includes lazy construction and output. The JSON image sizes are 26,345 / 138,634 / 112,782 ASCII bytes respectively, much larger than the original 3,215-byte sparse candidate packet. Do not send dense JSON images as a replacement for the existing protocol without a separate transport benchmark. Cold computation is far too slow for a provisional 300 ms freshness window in this execution environment. Do not show old evidence while waiting for a rebuild; withhold quantitative projection if not ready.

## Reproduce

From repository root, Node.js 22:

```sh
node research/scene-visualization/cached-projection-audit.mjs > cached-projection-local.json
```

CLI validates the fixture Git blob SHA-1 and uses performance.now. The exact final core was executed twice on connector-fetched fixture in V8 using Date.now; the CLI filesystem/hash/timing wrapper was not independently executed because the container's git ls-remote failed DNS resolution for github.com. Node v22.16.0 was present locally. See cached-projection-audit-results.json for deterministic metrics and both measured timing batches. No new paper-based claim; this is a geometric optimization.

## TouchDesigner decision

For a fixed display camera, consider sparse precomputed coefficient accumulation on the visualization host with a floating-point image buffer; keep source voxel snapshots authoritative, and label quantitative projected weight as heuristic. Derivative's [GLSL TOP documentation](https://docs.derivative.ca/GLSL_TOP), checked 2026-12-11, documents compute mode (GLSL 4.30+), output clearing and float32 texture formats. This supports a future gather/compute experiment, not an implemented TD shader or guaranteed precision. Clear output every snapshot, avoid display interpolation in quantitative mode, and compare any float32 path to this float64 reference. A camera move or unbuilt cell must not reuse incorrect coefficients. Before selecting this strategy, implement a byte-bounded cache, benchmark moving-camera/new-support workloads and compare float32 GPU output, actual cook and display latency against the reference. No acquisition, physical calibration, sensor protocol verification, GPU, actual display watchdog or live throughput test in this increment.
