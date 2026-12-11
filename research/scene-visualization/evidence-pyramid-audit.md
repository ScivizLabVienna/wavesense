# Evidence-preserving multiresolution display — 2026-12-11

Reviewed current main README, HANDOVER, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, experiments/room10m.mjs, and scene branch README, depth-prefix-audit.mjs/report/results, td_adapter.py, render-mailbox.md and scanout-binding.md. Builds on the depth-slab projection. No new literature or hardware claims; attempted fresh reads of Derivative GLSL TOP and TOP Common Page documentation failed. The proposed GPU behavior below is not a claim about TouchDesigner's actual mipmap implementation.

## Increment

A quantitative image hierarchy must conserve extensive quantities, not average ratios. Each pixel stores four nonnegative extensive quantities: heuristic evidence mass (score units), exported support volume (m³), explicitly zero-score exported volume (m³), in-room domain volume (m³). Unknown volume is domain minus exported support, not empty room. Coverage is support/domain only when domain is positive. None is a calibrated probability. Zero-domain pixels are outside the slab/room, not zero coverage inside it.

The new implementation uses a direct uniform-within-cell projection to generate a base image, then sums disjoint 2x2 child groups for all four channels; odd edge rows/columns remain as smaller groups, not discarded or stretched. The coarser boundaries are a subset of the finer boundaries. Consequently these levels are **not** generally uniform physical pixels. Preserve edges or explicitly resample to a uniform viewport by overlap; do not silently display them with uniform spacing. Derive ratios after summation; no renormalization on crop. For a future GPU implementation use a separate numerical pass with explicit edge handling, not an ordinary filtered mip chain on coverage colors. Keep fixed image orientation (row-major ascending second world axis) and explicit dimensions. Bind every derived level to its source frame identity and evidence deadline; a zoom or LOD switch does not refresh evidence. This increment does not implement that stream/display binding or an actual GPU shader.

## Tests

Use the existing synthetic radar-only packet (500 highest-scoring candidate cells), fixture blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, inherited seed 93261. Compare three views (60x60 top, 61x37 padded front, 53x41 cropped side), 12 depth windows each, five variants (actual fixture, absent, explicit zero, seeded weak sparse and arithmetic full-grid stress), seed 821401. Directly reproject at each coarsened set of physical boundaries and compare with aggregated base image. Direct projection shares its overlap and density assumptions across scales; this is a hierarchy validation, not independent RF inversion or localization validation.

180 cases, 1080 level comparisons, 1,765,206 assertions per execution. Two initial V8 executions of the source core and one execution of the retrieved committed core returned identical deterministic results. Maximum absolute per-channel pixel difference vs direct projection 2.01e-11; maximum absolute total difference 1.43e-11 (score units or m³ as applicable). All positive float64 channels at derived levels survived explicit little-endian float32 serialization; maximum relative rounding error 5.95e-8. Full-grid, absent, and explicit-zero semantics preserved. Fixture full-depth base totals match the previous slab audit to numerical precision.

| Full-depth fixture | Max error from averaging valid child coverage ratios | Max error if outside-domain children treated as zero | Evidence lost by dropping odd edge at first reduction |
|---|---:|---:|---:|
| Top | 2.872 percentage points | 2.872 pp | 0% |
| Padded front | 1.434 pp | 8.429 pp | 0% |
| Cropped side | 5.267 pp | 5.267 pp | 2.722% |

The ratio errors compare naive local equal-child weighting against correct domain-weighted coverage at each level, not recursive errors or actual GPU readback. The odd-edge baseline is an explicit floor-sized crop of incomplete groups, not a claim that GPU mipmaps do this. Cropped side also loses 2.692% of support volume and 4.280% of domain volume with this baseline. The root sums remain identical to the base totals for the conservative method.

## Software timing

300 loops after 30 warmups per view, two V8 runs, Date.now coarse wall timing. Reduce includes allocation and six derived levels but excludes initial projection. Pack includes explicit little-endian float32 conversion of all derived levels, excludes header, edge metadata and transport. No end-to-end rendering rate.

| View | Build hierarchy ms | Pack ms | Derived-level payload |
|---|---:|---:|---:|
| Top | 2.42–2.61 | 0.497–0.507 | 19,360 B |
| Front | 1.62–1.72 | 0.337–0.383 | 12,896 B |
| Side | 1.52–1.69 | 0.320–0.343 | 12,480 B |

Base payloads respectively 57,600, 36,112, 34,768 B. Derived payloads exclude base, JS objects and float64 working arrays. Prefer selecting one level for transfer, or compute on GPU when validated. Timings are environment-specific and not a measurement of live sensor or render throughput.

## Reproduce

From repository root:

```sh
node research/scene-visualization/evidence-pyramid-audit.mjs > evidence-pyramid-local.json
```

Source blob 8a62cca6e9f610b7435b9c604c0aef0fdc087c32; results blob 08308b2e4f7e279bac40e67b4ca87ae95c21ebbb. CLI wrapper validates Git blob SHA-1 and uses performance.now. Independently executing Node CLI was blocked by GitHub DNS failure (Node v22.16.0 available; git ls-remote failed). Connector readback and committed core execution succeeded. No real data, GPU, TD, acquisition, network or physical protocol validation this iteration. Radar 16x20, ~0.7m gates remain unverified hardware assumptions; no SDR contribution or transmission. No new anatomical shapes, no changes outside this branch.

## Decision / next gate

Use additive channels, then compute ratios with domain volume, for quantitative overview and zoom. Treat filtered color/coverage textures as aesthetic only. Validate explicit coarse pixel boundaries and orientation on GPU, compare readback of all four channels with the CPU reference, and couple display admission/expiry to the actual selected image before enabling physical output. For full camera motion and uniform arbitrary zoom, the nonuniform hierarchy is not a substitute for conservative reprojection.
