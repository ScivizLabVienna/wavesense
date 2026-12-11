# Unified paired-node sensing — 2026-12-11

Each mmWave board runs debug mode and is attached by serial/UART to its ESP32-S3 in SDR mode. Nominal five paired nodes. Both modalities feed one host fusion pipeline, then TouchDesigner. No Wi-Fi CSI. Verify concurrent SDR + UART firmware, pins, logic levels, queues, transport and throughput. Timestamp UART frames and I/Q blocks locally with node/boot IDs, sequences, acquisition intervals, clock uncertainty, calibration and reference IDs, gap and overflow flags. UART receipt is not chirp time; one ESP local clock does not imply shared RF carrier phase. USB multiplexing is proposed, not validated.

## Ambient sources and references
Passively discover available RF signals in the verified tuning range (initially 2.4 GHz); use authorized signals and aggregate features without decoding payloads or retaining identifiers. Dynamically rank anonymous candidate reference hypotheses by availability, reference quality, bandwidth, gain stability, clock uncertainty, geometry confidence and spatial diversity. Separate source detection from reference extraction and geometry calibration. Account for retune gaps, moving/intermittent emitters and correlated evidence; use hysteresis, expiry and revocation. No known transmitter position, coherent phase or direct SDR range assumed. Fallback to radar when SDR evidence is invalid.

## Optional active illumination
Research experimental ESP TX only in authorized shielded or conducted laboratory tests, disabled by default; upstream warns against radiative testing. Verify board memory, firmware, timing, RX/TX contention and legal compliance. For room-scale active illumination consider independently compliant authorized transmitters. Do not assume full duplex. Passive acquisition remains the main path.

## Unified pipeline
Use radar tensors and independently calibrated noncoherent SDR I/Q-derived features in a shared probabilistic or evidence-weighted field. Compare radar-only, SDR-only, naive and guarded fusion on paired held-out sessions including empty/static scenes, multiple targets, multipath, reference changes, gain shifts and dropout. No physical accuracy claim from synthetic results. Integrate causal tracking, revocation and sparse evidence-preserving visualization. Preserve unknown versus zero. All six workstreams contribute to this one pipeline; keep distinct branch workspaces only to avoid conflicts. Physical acquisition and combined regression remain outstanding.

## Coordination
[Issue #3](https://github.com/ScivizLabVienna/wavesense/issues/3) is the shared research/hardware coordination thread. [Hardware PR #1](https://github.com/ScivizLabVienna/wavesense/pull/1) remains separate until validation. Request actual board/firmware, UART frame format/cadence, concurrent SDR/RX and UART tests, I/Q block metadata, timing and transport/queue metrics, sanitized aggregate data and fixtures. No raw private recordings. Adapt assumptions to hardware reports.

## README figure
The reconstruction is unchanged numerical radar-only data (500 original exported voxels, maximum-over-height top projection). Node symbols denote the proposed paired topology; the bottom block diagram is a planned architecture, not measured RF propagation. SDR spatial effects are deliberately absent because the separate single-target attenuation experiment does not validate multi-target SDR reconstruction or real hardware. No additional artificial points, smooth surfaces or invented coverage.
