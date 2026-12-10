# Scene visualization: lossless sparse support packet v1

2026-12-10. This increment uses the main branch's exported 500 highest-scoring candidate cells from the 10 x 10 x 2.8 m synthetic radar-only scene (source blob `8b8b8e02ae643721ff8b0f8160d9e58f459a1509`). It is not a full reconstruction, a measured room, or a calibrated occupancy posterior. No raw RF data, actual sensor provenance masks, or SDR constraints are available. Reference person and furniture coordinates are never serialized.

![Support projections](support-projections.svg)

## Representation and results

The wire format is one ASCII JSON object followed by LF. Each column is `[ix,iy,z_mask,score_milli,...]`. The eight-bit mask specifies exactly which vertical cells were exported. Scores appear in increasing z-index order. Centers are `(index+0.5)*grid_m` in the source coordinate system (x/y horizontal, z up). The fixed v1 grid is 29 x 29 x 8 at 0.35 m; the last horizontal cell center is 9.975 m and its nominal extent extends past the nominal room boundary, inherited from the source sampler. Do not interpret that extension as occupancy outside the room; clip display glyphs to the room bounds. Unknown cells are not negative evidence; score 0 if explicitly present is different from absence. Integer milliscoring is exactly reversible at the source's 0.001 precision, not lossless for arbitrary future floating-point observations. The format is intentionally restricted to this synthetic fixture; reject other source and value semantics rather than mislabeling them.

| Encoding | Payload bytes per frame |
|---|---:|
| Object JSON (same metadata) | 23,176 |
| Flat integer tuples | 6,983 |
| Masked columns | 3,215 |

500 samples in 87 xy columns; 74 contain multiple z layers and 5 have internal missing layers. The median evidence-weighted vertical display-kernel sigma is 0.805 m, maximum 1.108 m. These are descriptive spreads of the **truncated exported evidence**, including a uniform-cell variance term, not calibrated spatial errors or posterior covariance. The moments summarize each column into one diagonal Gaussian display primitive; they cannot resolve vertical multimodality and must not fill gaps or create new measured cells. For display, clip to the explicit support mask (or draw the exact sparse cubes); never threshold a smooth Gaussian to infer body surfaces. The horizontal sigma equals cell width / sqrt(12), a display kernel choice, not horizontal localization accuracy. No shape/identity prior.

At an assumed 10 frames/s, the compact encoding would use 32,150 B/s of application payload (not TCP overhead, not measured sensor cadence). On this run's JS execution environment, 500 iterations/stage after warm-up gave 0.828 ms mean encode+serialize, 0.192 ms parse+decode, 0.168 ms column moment construction, using coarse Date.now timing. These measurements exclude network, sensor acquisition, renderer, GPU, and TouchDesigner; not a real-time throughput claim. Re-run on the target host before adopting the budget. The packet carries sequence, explicit synthetic clock ID, null acquisition timestamp, source, modality and score semantics. Future real acquisition must use a separate validated schema carrying clock/time uncertainty, per-modality evidence and calibration identifiers.

## Reproduce from repository root

```sh
node research/scene-visualization/scene-packet.mjs --export
node research/scene-visualization/render-support.mjs
```

The test checks exact round-trip, fragmentation/coalescing of ASCII LF frames across synthetic TCP chunk boundaries, invalid mask/row/metadata rejection, duplicate sequence, oversized input and truth leakage. The packet is a full snapshot, not a delta. A dropped sequence does not imply the missing scene is empty. The export writes an optional local column-display.json (not required for the figure). See results.json for recorded timing and counters. No random seed is used by this deterministic representation; inherited simulation seed 93261. Timing is environment-specific.

## TouchDesigner integration proposal (not yet run in TouchDesigner)

Use TCP/IP DAT with One Per Line callback format for initial prototyping; Derivative explicitly documents that TCP read boundaries are arbitrary and that line mode waits for a delimiter. Decode and validate the bounded message before updating a latest-frame buffer; reset sequence state on reconnect and reject malformed frames. Do not accumulate an unbounded table of old messages. Use a Script CHOP or a table/instancing path to map x,y,z world to TouchDesigner x,z,-y (Y up, right-handed), with score and provenance as separate channels. Exact voxel instancing is the default; optional Gaussian view is display-only and must preserve the support mask. Render repeatedly from the latest complete scene while exposing age/staleness separately; do not generate new measurements from the render clock. On disconnect mark stale, not empty. A live TCP sender and actual TD network/cook benchmark remain future increments. Keep the stream on a trusted LAN/loopback; no public listening port.

Primary implementation references checked:
- [Derivative TCP/IP DAT](https://docs.derivative.ca/TCP/IP_DAT) — LF row framing and arbitrary raw TCP read boundaries.
- [Derivative Script CHOP](https://docs.derivative.ca/Script_CHOP) — Python and NumPy channel generation.
- [Derivative instancing](https://docs.derivative.ca/Instance) — per-sample CHOP geometry instances.

## Next increment

Implement a replay sender with explicit latest-only backpressure and a tested receiver adapter, then exercise loopback fragmentation, reconnect, empty versus unknown support, stale-frame handling and actual TouchDesigner cook time. Compare optional display-kernel approximation against exact voxel support; keep separate from detection accuracy. No modifications to main.
