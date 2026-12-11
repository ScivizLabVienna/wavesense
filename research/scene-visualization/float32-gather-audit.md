# Float32 pixel gather — precision and transport audit (2026-12-11)

## Question and scope

Can a GPU-friendly per-pixel gather preserve the fixed-camera exact-volume evidence projection in single precision, and is uint16 normalized coefficient compression safe? Read current main README, HANDOVER, research/acquisition/experiment-log docs, room10m experiment, track README and previous cache/scanline source and report. Previous branch head: 1ae16ad71bfa3f55ed23b7e8ef9c96756f9717e7.

The source is the existing 500 synthetic radar-inference cells in 87 columns, frame.ndjson Git blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, inherited seed 93261. Grid 0.35 m is not measured resolution; weights are heuristic scores, not calibrated occupancy. No SDR fusion, no raw recordings, no anatomical shapes, no hardware data. Geometry code is derived from cached-projection-audit.mjs blob 2124b0077315a2e76a3bd798e072d0861f2a7935; the float64 scatter reference and float32 gather share identical geometric coefficients. This isolates numeric/storage error, not independent validation of geometry. No new literature-derived claim.

## Method

Transpose the cell-to-pixel sparse coefficients into compressed sparse rows (one row per pixel), with uint32 offsets, uint16 grid cell IDs (0..6727) and float32 fractions. Order terms canonically by cell ID; zero the weight vector each frame and reject duplicates, nonfinite/out-of-range weights, unbuilt cells and changed camera. Preserve active flags separately: a missing cell is unknown, not observed empty space. The quantitative image alone cannot distinguish absent from present zero-weight support; retain the authoritative source snapshot. Missing precomputed cell or changed camera fails closed instead of displaying a partial or misregistered field. This fixed-universe audit is not a dynamic bounded cache or a complete streaming implementation.

Compute each pixel independently as the sum of weight times volume fraction with explicit Math.fround for both product and sum. This is a CPU approximation of a non-fused float32 shader, not a GPU execution. Comparison: uniform uint16 quantization of fractions on [0,1] with nearest rounding (no renormalization). The float64 reference scatters the same unquantized coefficients. Render at 96 x 96 for each of three previous camera configurations. Fifty variants per camera include original and reversed ordering, absent support, known-zero scores, minimum and maximum scores, twelve single-cell stress cases chosen for small fractions and 32 seeded random subsets/rescores (seed 751904). The variants are perturbations of existing synthetic candidates, not 150 independent scenes.

## Deterministic results

2,842,078 successful assertions per execution; two exact core executions gave identical deterministic metrics. Relative L1 is sum(abs(pixel error)) divided by visible reference weight, with zero used when visible weight is zero. Support threshold 1e-12 in weight units is a numerical diagnostic, not a calibrated detection threshold.

| Camera | Float32 worst relative L1 | Float32 missing / extra positive pixels | uint16 worst relative L1 | uint16 missing positive pixel-frame instances |
|---|---:|---:|---:|---:|
| Overhead | 7.31e-8 | 0 / 0 | 3.71e-5 | 21 |
| Cropped | 6.61e-8 | 0 / 0 | 8.03e-4 | 1343 |
| Inside | 6.05e-8 | 0 / 0 | 8.44e-4 | 463 |

Float32 retained all positive coefficients and all strictly positive reference pixels in tested cases, and introduced no positive pixels outside exact numerical reference support. Reversing input order yielded identical gather pixels. Quantization rounded 943 positive cell-pixel fractions to zero (25+618+300) and lost 1827 positive pixel-frame instances above threshold (not distinct pixels); exact positive losses were 1843. It cannot be accepted for quantitative mode merely on the basis of its small global weight error. Float32 absolute mass error <=1.56e-6 and float64 reference partition error <=9.10e-12 for these tests. No probability or localization improvement implied.

## Storage and CPU timing

Typed coefficient storage only, excludes JS objects, transient builder and any GPU copies. Input values and active flags use another 33,640 bytes. Output float32 image is 36,864 bytes. CSR has a per-pixel offset overhead, so overhead camera is actually larger than the preceding cell-wise float64 cache (48,444 bytes). Do not assume universal savings.

| Camera | Float32 CSR | uint16 CSR | Prepare + gather + checksum mean | LE float32 binary materialization + checksum mean |
|---|---:|---:|---:|---:|
| Overhead | 61,090 B | 53,016 B | 1.005–1.018 ms | 0.539 ms |
| Cropped | 228,478 B | 164,608 B | 3.371–3.384 ms | 0.486–0.489 ms |
| Inside | 176,596 B | 130,020 B | 2.530–2.632 ms | 0.503–0.513 ms |

Two connector V8 runs, Date.now coarse batch clock, 1000 iterations after 30 warmup gathers. Prepare includes input validation and fresh dense arrays; gather includes fresh output allocation and checksum. Binary materialization allocates a new buffer and writes precomputed pixels little-endian with DataView; checksum includes a scan for first positive pixel. Excludes metadata framing, networking, sensors and GPU. No claim this is faster than the preceding cache; the main benefit is independent per-pixel work suitable for a gather shader. Cold coefficient construction plus CSR conversion remains 0.592–4.620 s in these runs; still incompatible with a provisional 300 ms evidence lease. Do not retain stale displayed geometry during rebuild.

## Reproduce

From repository root, Node.js 22:

```sh
node research/scene-visualization/float32-gather-audit.mjs > float32-gather-local.json
```

CLI verifies fixture Git blob SHA-1 and uses performance.now. The exact core was executed twice on connector-fetched fixture in V8 with Date.now; local git ls-remote failed DNS resolution for github.com, preventing an independent Node CLI run in this environment (Node 22.16.0 available). See float32-gather-audit-results.json for all metrics and timing batches.

## Integration decision

Use float32 CSR as a candidate for fixed-camera GPU gather, retaining float64 voxel/projection reference and separate active/unknown provenance. Do not use uniformly quantized uint16 fractions for scientific support. The existing sparse candidate TCP protocol remains authoritative; this experiment does not transmit dense images. Previous [GLSL TOP documentation](https://docs.derivative.ca/GLSL_TOP) review is the basis for investigating a compute path, not proof this layout is supported or implemented. A future shader test must validate buffer layout, integer IDs, offset bounds, float precision/FMA behavior, subnormal handling, image orientation, output clearing, actual GPU readback, cook latency and evidence-lease binding. Precomputation needs a byte-bounded policy for moving cameras/new cells; no new camera cache or physical hardware, actual protocol, sensor acquisition, real TouchDesigner or display timing was tested here.
