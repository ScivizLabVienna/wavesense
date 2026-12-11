# Gain nuisance and mixed-I/Q shape fingerprints — 2026-12-11

## Goal and method
Re-use the covariance-pair experiment (0fdbaba1861f11bd1f104637a8698810e3fd2bcd, source blob 4059e5a60128b0ee8e243616f5e5d7d186a40bee) with a fresh seed 2612112125 and the same radar generator and hypothesis family, reduced shortlist (10 cells), probe budget (6 per cell/map; 32 independent residual probes per count/separation bin) and 64 complex CS16 samples per receiver/window to bound runtime. Compare relative linear power, log power and normalized fourth magnitude moment K = mean(|x|^4)/mean(|x|^2)^2 calculated on the same simulated samples. Each arm refits its own point/area map and count-conditioned residual covariance, using the same seeds and probe budget. Pair method includes full covariance and count/separation-dependent residual mean. Feature units differ; inherited fixed variance regularizers are not optimally tuned and this is not a definitive comparison. K is exactly invariant to a constant nonzero scalar gain before clipping/quantization (three algebraic fixture tests), but not to additive receiver noise, within-window gain changes, source distribution shifts or mixed-source power ratio changes. A log-power difference to a reference receiver cancels a common multiplicative gain, not receiver-specific gain. No source labeling, payload decoding, RF clock coherence, or direct SDR ranging. Independent QPSK-like sources are hypothetical; additional source-shape stress replaces one source's symbols with zero-mean circular Gaussian samples. This is a distributional nuisance model, not an actual broadcast protocol or inference of modulation. Gain-step stress applies 1.8x amplitude halfway through the block on alternating receivers; common gain 1.5x all receivers; receiver noise shift .012 to .08 per component on alternating receivers. Gain and source shifts deliberately unflagged. Calibration/clock/revocation metadata remain synthetic.

Vendor [HMMD debug format](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) specifies Doppler-major 20 × 16 four-byte squared amplitudes and nominal .7 m gates. This is the documented format, not a measured response. For motivation, Swami and Sadler, [Hierarchical digital modulation classification using cumulants](https://doi.org/10.1109/26.837045), IEEE Trans. Commun. 48(3), 416–429 (2000), author abstract describes baseband fourth-order statistics; our normalized raw magnitude moment is not their cumulant classifier, and no reported classification or localization accuracy is transferred.

## Reproduction
`node research/radar-sdr-fusion/gain-shape-audit.mjs > /tmp/gain-shape.json`; compare parsed JSON to [results](gain-shape-audit-results.json). One direct V8 execution of final source completed before commit; independent Node CLI not executed. 260 tuning and 624 held-out windows **per arm**, five layouts (two tuning, three held out, independently fitted surveyed maps); 24 distinct test layout/seed pairs repeated across regimes. Each arm 2428928 complex draws, 20910 tensors (including calibration), 355754 covariance score evaluations, 28993 counted checks. Repeated computation across feature arms is not independent data. 54 aggregate per-regime radar metric parity checks, not per-sample byte comparison. All arms retain zero-weight exact fallback when selected/invalid. No latency or physical throughput measured. Feature maps require surveyed synthetic positions; support is conditional on the radar shortlist. Radar outage unknown and counted as missed targets; Brier/ECE omit unknown. 1.25m matching radius inherited, not measured resolution. Guard selection uses tuning-only worst-regime nondegradation of FP/FN/presence Brier.

| Feature / method | F1 | FP | FN | Presence Brier | ECE | Selected guard weight |
|---|---:|---:|---:|---:|---:|---:|
| relative / radar | 0.92705 | 45 | 37 | 0.05224 | 0.11524 | 0 |
| relative / sdr | 0.03282 | 521 | 540 | 0.24069 | 0.18641 | 0 |
| relative / pair | 0.79213 | 209 | 55 | 0.13777 | 0.15569 | 0 |
| relative / guard | 0.92705 | 45 | 37 | 0.05224 | 0.11524 | 0 |
| log / sdr | 0.05344 | 389 | 532 | 0.21538 | 0.17296 | 0 |
| log / pair | 0.83624 | 142 | 55 | 0.10309 | 0.11714 | 0 |
| log / guard | 0.92705 | 45 | 37 | 0.05224 | 0.11524 | 0 |
| moment / sdr | 0.05026 | 179 | 539 | 0.26245 | 0.21808 | 0 |
| moment / pair | 0.90409 | 59 | 49 | 0.04467 | 0.09858 | 0 |
| moment / guard | 0.92705 | 45 | 37 | 0.05224 | 0.11524 | 0 |

Empty-window false positive counts (MAP nonempty, 24 windows each):
| Regime | Radar | Relative pair | Log pair | Moment pair |
|---|---:|---:|---:|---:|
| empty | 0/24 | 0/24 | 0/24 | 0/24 |
| empty_gain | 0/24 | 24/24 | 24/24 | 0/24 |
| empty_common_gain | 0/24 | 3/24 | 0/24 | 0/24 |
| empty_gain_step | 0/24 | 24/24 | 24/24 | 3/24 |
| empty_source_shape | 0/24 | 0/24 | 0/24 | 2/24 |
| empty_noise_shift | 0/24 | 4/24 | 0/24 | 0/24 |
| empty_mix | 0/24 | 18/24 | 4/24 | 1/24 |
| empty_multipath | 0/24 | 5/24 | 5/24 | 0/24 |

Do not use a shape statistic as an independent gain monitor: the invariant removes the very evidence of constant gain and can be altered by the emitter distribution. A stable direct-path reference cannot renew a target-response calibration lease; require independent surveyed probes plus gain/noise/clip and timing metadata. Retain radar and SDR-only diagnostic alternatives with unknown outside support. The inherited replay is diagnostic, not a validated TouchDesigner wire packet; no z beyond fixed synthetic height, no free-space interpretation, no runtime activation. Production geometry stays disabled.

## Cross-track integration checkpoint
Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README/HANDOVER/index and previous fusion README/report/source reviewed. Radar ef2ca6efd360ee1b30cd7ddd63fafd44fdc48225: equal-count alternatives scarce, conservative guard never switches; temporal b84dd40894e908d7d87ddb8e3a269fb418d9fe94: longer wait exacerbates unseen gain-step false positives; SDR 81439f7612e70f59db13800eae96edd5c2e09f83: independent frequency anchors needed and drift can invalidate bounds; scene 845f3dc0e7aaee466835b2a1117df3f5fa93f5e8: ordered IDs preserve independent alternative membership, not occupancy; literature d5428ca12dd2586723eb5900c3670730a9f43794: independent target-response lease needed. Hardware PR #1 head 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d remains draft USB-only with no verified simultaneous UART/RX. PR #6 draft remains open, combined independent regression not verified; no merge this run. Ask hardware agent for independently measured noise floor and gain/AGC/filter state before and after each receive block, explicit clipping and sample gaps, source-change quality and anonymous epoch/interval metadata. No TX, raw personal data, IDs or hardware changes.

Next: frequency-selective features only where independent spectral identifiability/overlap is established; test local noise and filter response under surveyed probes and explicit within-window gain state. Stronger radar-only ambiguous hypotheses from radar-inversion before ranking spatial alternatives. No physical accuracy claim.
