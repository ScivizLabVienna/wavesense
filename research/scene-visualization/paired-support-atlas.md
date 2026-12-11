# Exact planar support codec and disagreement atlas — 2026-12-11

## Context

Read main README (1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8), unified sensing, acquisition/calibration, research plan, index, fusion and temporal README, own scene README, exact paired-reference display code/fixture/report and previous dual-lease code/report. Issue #3 latest work continues to find unsafe unvalidated SDR spatial transfer; hardware PR #1 still reports USB diagnostics only, no verified radar UART or concurrent SDR RX. Vendor [HMMD debug mode](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) specifies Doppler-major 20 × 16 four-byte squared amplitudes and nominal 0.7 m gates; exact installed firmware remains unverified. No new paper claim.

## Increment

Make all four alternative planar candidate sets losslessly representable in a sparse support field: joint, exact radar-only, independently recomputed reference-slot-0 and slot-1 revocation alternatives. A 20 × 20 grid at 0.5 m pitch is inherited from the synthetic detector (centers at 0.25 + 0.5 i); it is not measurement resolution. Preserve order and distinguish absent alternative (null) from present empty candidate output. The field stores membership bits, not probabilities or independent measurements. All unselected cells are unknown; zero bits do not imply free space. A union is a diagnostic comparison, never a fused occupancy estimate or simultaneous detections. No fabricated z, covariance, score, anatomy, source identities or new geometry. Group-wide revocation and independent leases still required; none of these alternatives are authorized for live display simply because they are encoded.

Three JSON snapshot representations share identical synthetic metadata (frame, time, node set, anonymous reference slots and original support ends/bounds, grid, variant mask). XY uses ordered coordinate lists; ID uses ordered cell IDs; rank uses sorted unique cell words, low 9 bits ID and four 3-bit ranks (zero absent, 1..4 candidate order). This preserves order even if different alternatives rank the same cells differently. Decoder strictly checks canonical rank payload, ranks, bounds, duplicate cells, missing versus empty and off-grid data. Metadata is retained but not validated for live authority; do not treat as production schema. Diagnostic only: prior lease/generation/invalidation protocol must choose exactly one eligible alternative before generating active instances. A planar overlay can use an independent TOP or instanced flat glyphs, not arbitrary 3D columns; [Derivative instancing](https://docs.derivative.ca/Instance) documents per-sample instances. No TD graph executed.

## Reproduce

From repository root, Node.js 22 or compatible:

```sh
node research/scene-visualization/paired-support-atlas.mjs --svg > /tmp/paired-support-atlas-results.json
diff -u research/scene-visualization/paired-support-atlas-results.json /tmp/paired-support-atlas-results.json
node research/scene-visualization/paired-support-atlas.mjs --bench > /dev/null
```

Pinned existing synthetic fixture blob eb65aee72c65148c560adb4634eba3dde874323b, seed 61211123, no new random draws. 105 frames, 387 present alternatives (including 39 empty), 33 absent; 677 candidate instances represented by 210 union cells summed over frames. 507408 counted checks per run; two direct V8 runs and a source-string replay matched report and SVG byte-for-byte. GitHub DNS failure still blocks independent local Node CLI/hash/filesystem wrapper reproduction. Tests check all 400 cells × four alternatives × three formats per frame, exact coordinate order and metadata, explicit empty/absent, malformed rank/ID/XY cases. No new raw samples.

| Format | Total JSON bytes (105 snapshots, no LF) | Candidate payload bytes | Largest snapshot |
|---|---:|---:|---:|
| xy | 59940 | 9207 | 733 |
| id | 54464 | 3731 | 601 |
| rank | 52462 | 1519 | 569 |
 
Rank encoding is smaller than ID in 105 frames, larger in 0, equal in 0; measure rather than assume deduplication reduces bytes. See separate benchmark JSON for coarse Date.now V8 per-stage encode, serialize, parse and decode times after warmup (160 × 105 operations per stage); no network, sensor acquisition, renderer, GPU, TD or actual fresh throughput claim. Timing is environment-specific and not part of deterministic regression.

## Visualization

![All changed candidate sets](paired-support-atlas.svg)

All 14 frames with different joint/radar position sets, no cherry-picking among changed sets; 166 common, 18 joint-only, 16 radar-only candidate positions summed across all 105 snapshots. 6 frames have fewer than three radar nodes and no candidates, 11 have no selected reference and exact radar fallback parity. The atlas is a comparison of counterfactual detector outputs, not truth or calibrated posterior. Markers use actual fixture coordinates, with no interpolation or trajectories. SVG generated but not visually checked in a rendering engine here. Do not select or color candidates based on agreement as a confidence score; methods share radar observations and errors.

## Decision

Retain a separate exact planar candidate support diagnostic with selectable independently valid alternative. Prefer ordered cell IDs as the initial implementation: packed ranks reduce complete JSON only 3.68% beyond IDs, and need more complex validation. Keep rank encoding as an optional diagnostic; verify on larger realistic packets before adopting it; this fixture codec does not replace existing scene/authority protocol. Preserve independent radar and SDR timing, reference incarnations, clock mapping and calibration provenance in future production binding. Request independently calibrated candidate regions/weights and actual timestamp/queue metadata; never infer probabilities from alternative agreement. No physical radar/SDR concurrence, RF calibration, TD cook, presentation, or live transport validated. No TX, raw recordings or real identifiers. Only scene-visualization branch/path.

Read-back audit: original commit 41cbd348e940dcdde38cd8266193f96c7835397c replayed successfully; strict numeric XY type check added (rejects coercible strings), one additional malformed case. All geometric and byte metrics unchanged. Repeated corrected source execution; updated benchmark timing is a fresh isolate run. The rank format saves 12.48% total JSON versus XY and 3.68% versus ID, despite 83.50% and 59.29% respective candidate-payload reductions. Metadata dominates here; no claim about larger scenes or measured transport.
