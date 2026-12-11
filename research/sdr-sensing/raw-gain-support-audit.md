# Raw-word gain metadata and decimation support — 2026-12-10

Read current main README, HANDOVER SDR requirements, all three docs, main SDR reference experiment, SDR branch README, gain-calibration and intra-tile audits and previous experiment. Starting SDR head eb992ada89ac7a51914c7674eed94f608dd0ec34. No hardware attached; no RF capture or transmission.

## Pinned primary-source audit

Upstream zsdr revision [25f7c167bd8878c2453559e6fe7dffbefbfb4339](https://github.com/cyber-murmel/zsdr/commit/25f7c167bd8878c2453559e6fe7dffbefbfb4339):
- [Sample chain](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/samples/chain.md) (blob d45180841bd218c47be58dcf627655768198665d): S3 bank words contain signed 10-bit Q low, I high; bits 27:20 are *unverified* upstream candidate gain metadata; do not treat them as physical gain. Preserve all 32 bits for local authorized bench validation.
- [Receive header](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_rx.h#L168-L186) (blob 677b3058cfa2fb1b071a928db6377c7c211a5abf): snapshot raw-word callback under radio lock is a possible acquisition point; raw words are not the ordinary CS16 stream. Header lines 314–329 extract only I/Q bits. The callback is a candidate for short local bench snapshots, not a proven continuous gain sidecar.
- [S3 ring](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/lib/zsdr/src/zsdr_ring.c#L193-L199) (blob f965e256f27a2706d8da4810e505710aa9e74057) describes two FIR stages, first 32 taps and decimation 8, second 18D/8 taps rounded up to 16. At D=64, L2=144, composite nominal maximum support L=32+8*(144-1)=1176 raw samples (~73.5 us at nominal 16 MS/s), output step 64. This is a conservative tap-support length, not measured group delay or exact ring output index mapping. Actual quantized taps, phase, alignment, history/reset rules and implementation indexing must be audited before deployment. [Ring docs](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/samples/rings-s3.md) (blob 2fc601b75ca0541e1e8167dd7e2f319f780ff243) describes raw ring mode as unpacked I/Q, not original 32-bit metadata transport. [Vector unpack](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/lib/zsdr/src/zsdr_ring_fir.S#L28-L71) masks 10-bit fields. Its historical comment calls low field I; use documented S3 measured orientation and verify with authorized known carrier.
- [Gain docs](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md) (blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa) describes AGC and fixed-gain dependence on RFTEST. Do not enable RFTEST or transmission for this investigation. No new paper-specific claims.

**Key implication:** metadata recorded at an output index alone cannot establish the gain over all raw inputs contributing to that decimated sample. Gain correction after a filter is not equivalent to correction before it when gain varies within support. A certified gain state must cover complete input support, including history, and subsequent FFT tiles must likewise account for all contributing support. Packing two distinct upper-bit words to equal I/Q is a many-to-one transformation; gain metadata cannot be recovered from CS16 in general.

## Experiment
Original synthetic rectangular two-stage FIR with the same nominal tap counts and decimation as above, not a port or numerical reproduction of the upstream Kaiser FIR. Constant complex input (random phase and magnitude 80–120 raw-code units), ideal scalar amplitude gains .25, 1, 2 with arbitrary codes 21,53,79; randomized reserved bits. Quantize to signed 10-bit. Eight conditions, 80 captures of 8192 raw words each; 5,242,880 synthetic words total. Each fixture has randomized transition location/duration. Missing samples represented explicitly, not inferred from zero; clips at raw positive rail deliberately injected. Conditional certificate is provided by the synthetic scenario; no latent gain is used by inference. Compare a weak gate accepting matching first/last gain codes and a full-support gate rejecting unknown codes, any transitions, missing or rail-clipped samples, and absent certificate. Power corrected by squared lookup gain; score >8% relative power error against original constant incident power. Wrong means threshold exceeded, not statistical calibration failure. Unknown metadata semantics always abstain. A lying metadata scenario demonstrates limits. Initial 5% tolerance failed stable assertion due to quantization; revised to 8% after checking worst-case rounding bound at minimum magnitude 20 (2*sqrt(.5)/20+.5/400 < 7.2%). This is a diagnostic threshold, not a pre-registered physical requirement.

Run from repository root: `node research/sdr-sensing/raw-gain-support.mjs`

Seed 6121022. Exact function executed twice with identical results in JavaScript (53057 assertions each). Node CLI not independently run in this iteration. No timing claims.

| Condition | Outputs | Endpoint accepted / wrong | Full-support accepted / wrong |
|---|---:|---:|---:|
| stable | 8800 | 8800 / 0 | 8800 / 0 |
| step | 8800 | 7331 / 0 | 7331 / 0 |
| hidden_excursion | 8800 | 7681 / 909 | 6772 / 0 |
| unknown_code | 8800 | 7681 / 0 | 6772 / 0 |
| gap | 8800 | 8240 / 1397 | 6772 / 0 |
| raw_clip | 8800 | 8800 / 1918 | 6772 / 0 |
| false_metadata | 8800 | 8800 / 1841 | 8800 / 1841 |
| unverified | 8800 | 0 / 0 | 0 / 0 |

[Machine-readable results](raw-gain-support-results.json). The full-support gate prevents mixed-gain and known corrupted-support errors in this controlled fixture, but fails when metadata is falsely constant. This is a conditional software result, not evidence that the S3 gain bits work or that power is proportional to a physical gain state. Analog saturation, phase changes, DC, noise floor and frequency response can vary without a digital rail flag; even correct constant gain is insufficient for physical calibration.

## Decision and falsification
Keep SDR fusion disabled. Before considering a receive-only sidecar, validate candidate bits locally in raw snapshots against an independent known stationary input across controlled receive levels, repeated sessions, temperatures and configuration changes. Evaluate code stability, latency relative to actual gain changes, discontinuities, gain-vs-code mapping, clipping, frequency dependence and additive floor. Use an authorized existing signal or shielded conducted setup, never experimental transmitter. Preserve raw words privately; publish aggregate code/level statistics only. Do not silently use synthetic gain map. If semantic validation succeeds, design a minimal receive-only metadata sidecar with raw index epoch and per-output complete-support validity, including filter history after gaps, resets and retunes. Measure overhead and sample loss on one board before five-node operation. If validation fails, keep uncalibrated diagnostics. No hardware, calibrated power, physical reference, acquisition rate or localization claims. Only SDR path changed.
