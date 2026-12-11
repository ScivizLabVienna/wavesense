# Wavesense

Research prototype for real-time, non-wearable dual-frequency RF motion reconstruction: distributed 24 GHz S3KM1110 radar debug spectra and 2.4 GHz ESP32-S3 software-defined receivers. No Wi-Fi CSI dependency.

> **Continuing the research with physical hardware?** Start with the [complete agent handover prompt](HANDOVER.md), including the unified paired-node architecture and research branches, live acquisition and calibration, validation gates, and TouchDesigner integration.

## Unified paired-node architecture

Each mmWave debug-mode module connects via UART to its associated ESP32-S3 operating in SDR mode. The nominal five paired nodes feed one fusion pipeline with dynamic ambient RF references. See [unified architecture](docs/unified-sensing.md), [research index](research/README.md), [first synthetic fusion experiment](research/radar-sdr-fusion/README.md) and [hardware coordination](https://github.com/ScivizLabVienna/wavesense/issues/3). These are experimental and not enabled in the baseline. The [hardware-validation draft](https://github.com/ScivizLabVienna/wavesense/pull/1) remains separate.

## Current reconstruction — synthetic baseline

![Conservative numerical radar reconstruction and planned paired ESP SDR topology](assets/room10m-paired-sensing.svg)

**Not measured hardware data.** Five simulated 24 GHz radars with proposed co-located ESP SDR nodes. No SDR contribution is shown in this multi-target room reconstruction; the SDR fusion experiment is separate. The node/illumination diagram is conceptual. The image shows the 500 highest-scoring cells on a 35 cm grid, not a 35 cm measurement resolution. Colors encode heuristic evidence, not calibrated probabilities. Vertical columns and false clusters are retained; reference markers identify true person/furniture centers, not reconstructed geometry. The top view uses the maximum score over height. [Source data](experiments/room10m-cloud.json).

## Research question
Does calibrated SDR-derived motion evidence improve 3D localization, velocity estimation and uncertainty over low-cost FMCW radar alone, on held-out recordings? The intended output is a persistent probabilistic dynamic field rendered in TouchDesigner. Dense geometry must be labeled as inferred, not measured.

## Status (2026-12-09)
Simulation and protocol design only; no physical sensor measurements, trained neural network or validated real-time performance yet.

## Reproduce
The initial synthetic experiment uses Node.js (no dependencies):
```sh
node experiments/observability.mjs
node experiments/room10m.mjs
node experiments/threshold-diagnostic.mjs
node experiments/temporal-diagnostic.mjs
node experiments/sdr-reference.mjs
node experiments/render-room10m.mjs
node experiments/render-room10m-paired.mjs
node research/radar-sdr-fusion/noncoherent-fusion.mjs
```
See [research plan](docs/research.md), [single-target results](experiments/results.json), [multi-target results](experiments/room10m-results.json), and [threshold diagnostic](experiments/threshold-results.json).

## Architecture
1. Timestamped 24 GHz range-Doppler power frames and receive-only SDR I/Q captures, with calibration metadata and dropped-frame counters.
2. Sensor-specific forward models and uncertainty-weighted backprojection.
3. Causal tracking / state-space temporal fusion; add learned residuals only if they improve a classical baseline.
4. Sparse dynamic occupancy, velocity and Gaussian primitives with per-modality provenance.
5. Local streaming to TouchDesigner; render rate is not measurement rate.

## Safety and reproducibility
ESP SDR upstream is experimental and warns against radiative tests. Do not enable its transmit path. Use receive-only experiments or shielded conducted bench tests, with authorized signals and applicable local RF rules. Record only consenting participants; keep raw recordings out of this public repository. No third-party firmware copied here; upstream licensing applies to any later integration. No license selected for original code yet.

