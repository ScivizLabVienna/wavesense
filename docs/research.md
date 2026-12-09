# Research plan — 2026-12-09

## Hypotheses
H1: Non-coplanar sensor placement improves vertical observability of range-only targets.
H2: Calibrated 2.4 GHz observations improve held-out localization or velocity error beyond five 24 GHz radars.
H3: A causal learned residual improves temporal consistency beyond a classical filter without degrading measurement consistency.
H4: A learned geometry prior improves held-out surface metrics, but inferred geometry remains distinct from measurements.

## Hardware audit
- Five S3KM1110 radar nodes and five ESP SDR receivers are a proposed configuration, not an inventory measurement.
- Radar: working protocol hypothesis is a 16 x 20 range-Doppler power tensor; nominal range gate ~0.7 m. Confirm shape, serialization, units, range offsets, Doppler mapping/sign, static clutter suppression, refresh rate and baud rate on the actual firmware. Do not treat power as complex I/Q or the 20 bins as calibrated velocities.
- ESP SDR: [upstream](https://github.com/cyber-murmel/esp-sdr-zephyr), [sample chain](https://github.com/cyber-murmel/esp-sdr-zephyr/blob/main/doc/samples/chain.md), [hardware quirks](https://github.com/cyber-murmel/esp-sdr-zephyr/blob/main/doc/hardware-quirks.md). Upstream documents complex capture, 16/40/80 MS/s burst modes, USB transports, gain instability and radio takeover. Verify actual bandwidth, sustained host rate, loss, capture timestamps, gain and phase stability; normal Wi-Fi cannot be assumed concurrent on the same radio. Receive only. Upstream explicitly warns against radiative testing.
- [S3KM1110 third-party library](https://github.com/2Grey/s3km1110) documents nominal range gates and 115200 baud but does not implement debug parsing. Capture vendor protocol and example frames before implementing the parser.
- Independent clocks: no cross-device phase coherence assumed. Unknown illumination means raw I/Q alone is not a calibrated range measurement. Begin with power changes and reference-assisted Doppler where feasible, not absolute phase or bistatic delay claims.

## Physical model
For radar i at position s_i, target x and velocity v, r_i = ||x-s_i||, radial speed = (x-s_i) dot v / r_i. A monostatic Doppler frequency has magnitude 2 * radial speed / wavelength; calibrate sign convention. Model bin-integrated response with calibrated range/Doppler kernels, antenna gain, clutter and noise. Incoherent sums of target power are an approximation, not an exact scattering model.

A bistatic transmitter a and receiver b predict excess path d = ||x-a|| + ||x-b|| - ||a-b||, and Doppler proportional to its time derivative. That constraint is usable only if the corresponding reflected component can actually be resolved and referenced. Otherwise use learned/calibrated link attenuation or spectral features with empirical noise models. No coherent combination across frequency bands.

Maintain occupancy, velocity, covariance and modality provenance in world coordinates. Fit physics first, then compare learned residuals. Use voxel posterior as baseline; sparse Gaussians may improve rendering and memory efficiency. Never equate grid spacing with resolution.

## Initial synthetic experiment
Run `node experiments/observability.mjs`. Deterministic seed; 160 uniform single-target trials, 3 m square, 15 cm grid, 0.7 m quantization and 0.12 m prequantization noise. Compare four coplanar radars, five coplanar radars, and one elevated fifth radar; the latter also receives hypothetical oracle SDR excess-path constraints at 0.5, 1.5 and 3 m standard deviation. Posterior mean on a bounded uniform grid, approximate Gaussian likelihood. All cases share targets and noise. No association errors, Doppler, beam pattern, multipath, clutter or extended targets. Not hardware accuracy.
See [results](../experiments/results.json). Exact coplanar mirror ambiguity is tested. The oracle SDR ablation quantifies conditional benefit, not demonstrated capability. At 3 m SDR noise the benefit is marginal. Extend to multiple targets and correlated errors before claiming robustness.

## Literature: verified entry points and transfer limits
| Work | Role | Transfer limitation |
|---|---|---|
| [DART, CVPR 2024](https://wiselabcmu.github.io/dart/) | Differentiable range-Doppler inversion | Original needs moving radar and static scene; stationary dynamic target formulation differs |
| [RF4D, CVPR 2026](https://zhan0618.github.io/RF4D/) | Time-dependent occupancy, flow and radar power rendering | Different angular input; per-scene fitting is not live inference |
| [DiffRadar, 2026 preprint](https://arxiv.org/abs/2607.12265) | Gaussian physics-aware reconstruction | Mobile SLAM and angle-resolved inputs; reported throughput not our performance |
| [3DPS, 2026 preprint](https://arxiv.org/abs/2609.11894) | Complex RF forward rendering | Phase/material parameters and observations not available from radar debug power; offline scene fit |
| [Radio Tomographic Imaging, 2010](https://doi.org/10.1109/TMC.2009.174) | Attenuation-based regularized reconstruction | Requires usable links and calibrated observations |
| [Variance-based radio tomography, 2009 preprint](https://arxiv.org/abs/0909.5417) | Motion intensity from link variability | Not direct range or fine geometry |
| [mmWaveFlow, CVPR 2026](https://github.com/suchang-99/mmWaveFlow) | Optional learned refinement / synthetic data | Requires paired sparse/dense geometry; sensor-domain mismatch |
| [RF4D code](https://github.com/zhan0618/RF4D_code) | Reference implementation | Audit license and dependencies before reuse |

Candidate literature to audit next: NeRF2/NeWRF, distributed 3D radar signatures, multistatic synchronization, RadarDINO, SpectralPillars, UFMF, Complex-Flow Mamba and generative radar densification. Do not run overlapping generative models sequentially. Compare one lightweight causal model against classical baselines; no neural model is currently implemented.

## Milestones
1. Instrumentation: capture empty room and known moving reflector; validate radar frame layout and timestamping; capture authorized RF signals on receive-only SDR with fixed gain and loss counters.
2. Calibration: record surveyed node poses, radar range and Doppler response, host/device clock offsets and uncertainty; assess mutual 24 GHz interference.
3. Build sparse range-Doppler forward/backprojection and a multi-target temporal filter. Add clutter and multipath tests and simulated dropped frames.
4. SDR branch: measure repeatability, reference availability and feature/target correlation; choose attenuation, spectral or reference-assisted Doppler features based on actual observations. Compare radar-only vs fused on identical sequences.
5. Train a small causal temporal residual only after collecting paired data; evaluate across held-out participants and rooms, with optical reference where appropriate.
6. Implement TouchDesigner stream with versioned timestamps, world coordinates, confidence and provenance. Distinguish acquisition, processing and rendering latency.
7. Optional flow-matching or Gaussian field optimization if justified by measured accuracy and compute budgets.

## Evaluation
Report 3D and vertical error, velocity error, false positives, missed tracks, uncertainty coverage, p50/p95 end-to-end latency and sensor dropout. For dense geometry use Chamfer distance, precision/recall at declared tolerances and held-out sensor measurement residuals. Split by room/participant/session, not randomly by frame. Use consented captures and keep raw recordings private.

