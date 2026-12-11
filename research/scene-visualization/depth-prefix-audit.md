# Integer depth-prefix cache for interactive slabs — 2026-12-11

## Motivation and scope

Continue the depth-slab coverage audit (documentation commit 3562e414c2f0de2f5b7aa7501c634173dcc7e25b). Repeatedly adjusting a depth window on one immutable reconstruction should not require rescanning every candidate. Reviewed current main README, HANDOVER, all three main docs, room10m experiment and results, track README, preceding slab code and results. Source is the existing 500 synthetic radar-only candidates from frame.ndjson, blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, inherited simulation seed 93261. No new shape, sensor or paper claim. Elementary prefix integration; no external literature needed. Hardware debug tensor and range gates remain unverified protocol hypotheses.

## Method

For each viewing axis, map cells into horizontal columns of depth layers. Cache cumulative sums of three integer quantities at each layer boundary: score_milli * 1400, exported depth in mm, and explicitly zero-scored exported depth in mm. The depth extent is 350 mm except the last horizontal layer (200 mm); 1400 is their least common multiple. For an integer-mm endpoint within a layer, add the fraction of that layer to its prefix. Score contributions are exact integers because the layer length divides 1400; depth contributions are exact because a layer is either exported or unlisted. A slab is the difference of two prefixes. Clamp endpoints to the room. All values fit the chosen types: max score prefix <= 29 * 1000 * 1400 = 40,600,000 (uint32); depth <= 10000 (uint16). This is not a general arbitrary-resolution or arbitrary-score method.

Convert score integrals to score units and scatter column mass, support volume, zero-score volume using cached 2D pixel overlap areas, as in the previous audit. Preserve in-room domain volume separately. Ratios are derived only after aggregation. No normalization across crops. Unlisted remains unknown, explicit zero is not measured free space; support volume is not occupancy or confidence.

## Validation

Three views (top, padded front, cropped side), five variants (actual fixture, absent, explicit zero, full-grid arithmetic stress, seeded weak sparse variant with scores 0 or 1), 49 intervals per combination (full, outside, 1 mm, cell boundaries, room edge, random cuts). Stress seed 940271. Total 735 comparisons and 3,788,651 successful assertions per execution. Two V8 executions of the exact source function yielded identical deterministic results. Every column's three integer quantities matched the direct candidate scan exactly. Independently computed cropped-cell totals agreed with scattered images within 2.67e-11 score units, 2.98e-11 m^3 support, and 2.71e-13 m^3 zero-score volume. Full-grid arithmetic stress covered the full in-room volume; unknown and explicit zero stayed distinct. The actual fixture's full-depth positive pixel counts match the preceding slab audit (497 top, 1565 front, 1341 cropped side). Direct scan and prefix share grid and pixel-scatter code: this checks the depth optimization, not an independent renderer.

## Timings: repeated slabs on one immutable frame

Two V8 executions, 1000 iterations per stage, coarse Date.now. Times in ms per operation, ranges across runs. Build includes input validation and mapping; direct scan uses already mapped cells. The prefix query excludes image scatter. Query + image includes pixel arrays, domain volume and scatter. Packing separately materializes four native-endian float32 channels (mass, volume, zero volume, domain); no wire header or readback. Geometry overlaps are precomputed in all timings. These are isolated software timings, not sensor, network, GPU or TouchDesigner measurements.

| View / variant | Build | Direct scan | Prefix query | Query + image | Float32 pack |
|---|---:|---:|---:|---:|---:|
| Top / fixture | 0.371–0.402 | 0.197–0.210 | 0.054–0.056 | 0.544–0.591 | 0.429–0.515 |
| Front / fixture | 0.791–0.817 | 0.184–0.192 | 0.100–0.112 | 0.621–0.707 | 0.269–0.326 |
| Side / fixture | 0.556–0.609 | 0.175–0.189 | 0.057–0.063 | 0.505–0.548 | 0.265–0.277 |
| Top / full grid | 4.358–4.850 | 2.368–2.578 | 0.407–0.412 | 3.661–3.869 | 0.435–0.475 |
| Front / full grid | 4.211–4.662 | 2.377–2.433 | 0.145–0.149 | 1.576–1.597 | 0.273 |
| Side / full grid | 4.348–4.412 | 2.450–2.481 | 0.129–0.146 | 1.574–1.641 | 0.262–0.301 |

Prefix arrays occupy 60,552 B for top and 55,680 B for front/side, excluding geometry cache, active column list, input mapping, image arrays and language overhead. Conservative amortization (charging full build including mapping against a pre-mapped direct scan) is about 3 top, 10 front, 5 side slab queries per fixture. For one query per new sparse frame, direct scan is likely cheaper. Full-grid stress is not a realistic measured candidate distribution. No end-to-end rendering speedup established: scan + scatter not timed separately as a paired baseline. Packing is not a validated wire protocol.

## Reproduce

From repository root, Node.js 22:

```sh
node research/scene-visualization/depth-prefix-audit.mjs > depth-prefix-local.json
```

The wrapper validates the Git blob SHA-1 and uses performance.now. Core tested twice; code and result files read back from branch, code blob ebf3ad1abda6db44331e129db3a8cbf7ee118f8d and results blob e2cf69b372acb24d683a29b98e396d02f4495d1b. CLI not independently run: container has Node 22.16.0 but direct GitHub checkout fails DNS, connector accesses repository. No actual TD runtime or physical measurements.

## Decision

Use prefix caching as an optional interactive multi-slab path, not unconditional replacement for the existing direct scan. Rebuild whenever the immutable displayed frame or score semantics changes; bind cache to frame identity and do not renew evidence lease on a view change. Keep direct scan for one-off slices and independent regression checks. Further integration must test shader/image orientation, numeric readback, freshness identity and actual TouchDesigner timings. Scope restricted to synthetic heuristic scores, uniform within-cell display assumption and integer-mm slabs; no calibrated probabilities or live SDR contribution. No raw recordings, no transmission, no main modifications.
