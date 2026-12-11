# Gaussian display support audit — 2026-12-10

![Vertical Gaussian support audit](gaussian-support-audit.svg)

## Question

Return to spatial representation after the display-lease experiments. Does the original column moment Gaussian preserve the actual exported voxel weights, even when clipped to the support mask? No: column-wide renormalization preserves the total but redistributes weight among supported cells. For a scientific display, retain the exact sparse voxel packet as authoritative. A smoother display must not silently change the evidence values or introduce support.

## Reproduce

From the repository root on research/scene-visualization, using Node.js:

```sh
node research/scene-visualization/gaussian-support-audit.mjs --export > /tmp/gaussian-support-audit-results.json
```

On Windows use a writable local output path. Input is the existing frame.ndjson Git blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, derived from main's room10m.mjs (blob 7fd93fe471db065112a39b025cec9319775d5464, inherited seed 93261, separated scenario frame 5, range-Doppler mode). No new stochastic inputs. Main README, handover, research, acquisition and experiment-log docs, room10m source/results, own README, packet and projection source, freshness/attribution reports and last scanout-binding code/report reviewed. Branch was 43 commits ahead and 2 behind main at start; no merge or rebase attempted.

Two executions of the original JS core, followed by two executions of the exact connector-retrieved committed core, produced identical results and SVG text. 1,115 explicit checks per execution, including independent midpoint quadrature at 128/256/512 subintervals, support accounting, and fixture shape/provenance checks. Node v22.16.0 is installed but direct git access failed DNS resolution; Node CLI/hash/file wrapper and actual SVG rendering were not independently executed. No measured acquisition, compute, serialization, GPU or TD timings in this increment; wire format unchanged, and the diagnostic quadrature is not intended as a real-time renderer.

## Design

87 actual exported xy columns, 500 known cells, 196 unlisted cells within those columns (16 internal missing vertical cells, distributed across five noncontiguous columns). All other xy columns are excluded from this vertical-only audit. The 0.35 m grid is a reconstruction discretization, not resolution. The weights are positive heuristic source scores, not calibrated probabilities, and the selected top 500 omit unknown evidence. Each column's Gaussian uses the score-weighted mean and variance plus uniform-cell width squared/12, as in scene-packet.mjs. Its total integral over the full real z axis is scaled to the sum of source scores. Compare:

1. Unmasked: integrate the Gaussian into the eight vertical cells, including unlisted cells; report tails outside z in [0,2.8 m].
2. Masked + column normalization: zero unlisted cells and normalize retained integrals to the original column sum.
3. Cell-conservative display: for known cell k, use the same Gaussian profile but normalize within that cell to its individual original weight, with density s_k*g(z)/integral_cell(g). For unknown cells the display contribution is zero but the unknown label remains. Independently integrate with twice the quadrature resolution. A cell-conservative profile need not be continuous at boundaries; its pointwise amplitude may exceed one and is not an evidence probability or opacity. Source score remains a separate unchanged channel.

| Method | Unknown weight / total source | Outside vertical room / total source | Known-cell mean absolute weight error | Known-cell max absolute error |
|---|---:|---:|---:|---:|
| Unmasked Gaussian | 2.21% | 7.78% | 0.208754 | 0.587140 |
| Mask + column normalization | 0% | 0% | 0.219129 | 0.457502 |
| Cell-conservative | 0% | 0% | 0.000000090 | 0.000001297 |

Unmasked Gaussian assigns integrated weight above 0.1 to 25 unlisted cells in 14 columns, including one above 0.5. Thresholds are display diagnostics, not detection thresholds. Column normalization removes unsupported weight but alters known-cell values substantially; it even increases average absolute error on this fixture. Cell-conservative numerical residual comes from quadrature. This is a deterministic representation comparison, not localization, ground-truth, recall or real-world reconstruction validation. The SVG shows cells ordered by xy column index rather than a spatial projection; orange identifies unsupported weight. No human shapes added.

## Primary sources and transfer limits

- Kerbl et al., *3D Gaussian Splatting for Real-Time Radiance Field Rendering*, SIGGRAPH/ACM TOG July 2023, [author project](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/), [arXiv:2308.04079](https://arxiv.org/abs/2308.04079) (8 August 2023), [official implementation](https://github.com/graphdeco-inria/gaussian-splatting). Uses calibrated optical imagery and SfM initialization, optimizes anisotropic radiance/opacity primitives, and renders novel views. It does not validate RF occupancy or provide a sensor-support guarantee. Do not transfer published rendering rate or optical quality to Wavesense. No third-party code copied or run.
- Derivative GLSL MAT documentation and Waveshare HMMD protocol page could not be retrieved during this run. Actual radar tensor shape, range/Doppler mapping and TD implementation remain unverified.

## Integration decision and falsification

Default to exact voxel instancing. If adding a Gaussian view, retain per-cell source values and mask in the same immutable frame as the display primitives. At each world-space sample, determine the actual cell index, reject outside room, use exact integer mask lookup (not interpolated occupancy), and expose original score separately from optional display shading. Clip BEFORE projection or blending; clipping a projected screen footprint is not equivalent to world-space masking. Use x,z,-y coordinate conversion as previously specified. A smooth profile may create visual contrast inside a supported cell; label it as a display kernel and do not infer anatomy or higher resolution. The test only integrates vertical profiles at fixed xy columns; it does not prove a 3D splat, ray marcher, alpha compositor, raster filter or physical display implements the rule. Horizontal spread, boundary clipping of partial xy cells, view dependence, and screen-space filtering require a separate validation. Test a known missing cell, neighboring unsupported columns, oblique projection and room-edge cells; compare a CPU world-space reference against GPU output, with separately timed serialization, shading and presentation. Retain prior expiration/identity protection. No hardware measurements, RF transmission, raw recordings or changes to main/other tracks.
