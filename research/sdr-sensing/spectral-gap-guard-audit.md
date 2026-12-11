# Iteration 5 — contiguous FFT tiles and reference contamination
Date: 2026-12-10. Synthetic only, no boards connected, no RF control, no raw real recordings.

## Starting point and primary sources
Read main README, research/acquisition-calibration/experiment-log docs and SDR reference test at main 3efda8f044debbe084c0c3d35eeb414593bced9f; compared main against existing SDR branch (12 commits ahead before this increment); read branch README, decoder, gap-aware power and results, clock and power-confounding audits. This addresses the previous audit's proposed spectral test.

Rechecked upstream at revision [25f7c167bd8878c2453559e6fe7dffbefbfb4339](https://github.com/cyber-murmel/zsdr/commit/25f7c167bd8878c2453559e6fe7dffbefbfb4339):
- [osmosdr README](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst) (blob f9f49badb9b813956564f1f9c8598629a0c79600): upstream lists 125/250 kS/s among available rates, reports short upstream gapless tests and explains index jumps and settings-change ring restarts. Not a Wavesense throughput measurement.
- [Receiver impairments](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/impairments.md) (blob 7312ed98e2e9105942f73f48fd9e2dd4ca45ae6b): DC offset varies with gain, LO and AGC/boot; clipping can produce in-band products. Digital guard bands cannot prove a reference uncontaminated. CS16 numeric saturation check is only an illustrative host check, not a physical ADC clipping detector.
- [Sample chain](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/samples/chain.md) (blob d45180841bd218c47be58dcf627655768198665d): describes decimation, I/Q ordering and multiple chip-specific capture paths. Do not equate configured rate with calibrated passband or frequency sign. No new paper-specific performance claim is made.

## Method and contract
Use existing normalized ordered CS16LE blocks, split on ambiguous boundary, configuration or clock reset before extraction. Caller partitions blocks at the exact requested 2048-sample window boundaries; extractor rejects overlaps, out-of-window blocks and ambiguous segment flags. Preserve exact BigInt sample indices. No actual adapter/USB acquisition is implemented in this experiment. Tile length 256 samples; eight tiles per window, 125 kS/s nominal, 16.384 ms window, 488.28125 Hz bin spacing. Complete tiles only, at least four required; periodic Hann taper. The periodogram per bin is abs(FFT(w*z))^2 / (N * sum(w^2)); summing the full spectrum yields window-weighted mean power by Parseval. Average linear bin powers across accepted tiles, never concatenate disjoint observations as if consecutive. Fixed bins [27,33] for signal, [38,42] for reference, [35,37] and [43,45] for reference guard. Guard rejects if total guard power exceeds 10% of reference-band power. These are deliberately selected synthetic bands and thresholds, not a discovered RF reference. No low-frequency Doppler estimation is attempted (bin width is far too coarse).

Compare rectangular and Hann zero-filled nominal tiles, with the same guard threshold, against Hann complete-only. Zero fill is diagnostic only. This is a conservative test of whether data gaps can corrupt spectral separation and whether an adjacent-band guard is sufficient. It is not a motion detector or a classifier of RF sources.

## Reproduce
From repository root:
```sh
node research/sdr-sensing/spectral-gap-guard.mjs
```
Exact functions executed in a JavaScript runtime; all 12 assertions passed before commit. Node CLI wrapper not independently run. Seed 6121016, 80 paired randomized phase/noise windows per condition; 400 distinct fixtures across five conditions, 1200 method evaluations. Signal amplitude .45 at bin 30.37, weak reference .025 at bin 40.2 (ideal reference power .000625), additive DC (.1,-.06), uniform component noise ±.003. Nearby interferer .09 at bin 36.3; cochannel interferer .05 at reference frequency and phase (deliberately worst-case indistinguishable constructive addition). All tones synthetic. Clustered gaps delete one entire tile and 32 samples within another; scattered gaps remove 32 samples in every tile. No motion, source modulation, actual RF waveform, channel model, gain changes or hardware observations.

| Condition | Sample coverage | Hann zero-fill accepted | Hann complete accepted | Complete accepted median absolute reference error |
|---|---:|---:|---:|---:|
| Clean | 100% | 80/80 | 80/80 | 0.0127 dB |
| Clustered gaps | 85.94% | 0/80 | 80/80 | 0.0161 dB |
| Scattered gaps | 87.5% | 0/80 | 0/80 | N/A |
| Nearby interference | 100% | 0/80 | 0/80 | N/A |
| Cochannel interference | 100% | 80/80 | 80/80 | 9.5422 dB |

Rectangular zero-fill accepted no windows, even in the clean case: strong off-bin spectral leakage trips the guard under these selected bands and power ratio. This does not imply rectangular windows universally fail. Zero-fill cases here report rejection, not erroneous accepted power; do not claim a measured reduction in false alarms. Results in [spectral-gap-guard-results.json](spectral-gap-guard-results.json). Reference contamination exactly in band remains invisible to this guard and biases the ratio even though every window passes. A higher overall coverage fraction does not necessarily mean a usable contiguous spectrum. Rejecting a tile is not reconstructing its missing samples; loss correlated with RF amplitude may bias retained tiles. No calibrated detection thresholds, throughput or actual reference availability. Only the valid flag may be used for quality gating, and even that does not imply a verified clean reference.

## Decision and physical falsification
Keep these features diagnostic. Record complete tile count, sample coverage, guard powers and absolute frequency settings; retain raw block headers locally. On a receive-only permitted bench setup, sweep an independently characterized input across the intended passband, measure leakage, gain dependence, image response, DC and clipping, repeat with offsets and gaps; use a separate reference monitor to establish whether any in-band proxy is stable. Evaluate withheld sessions and source changes; include a no-target source-power change and overlapping-source negative control. Do not enable TX or assume usable waveform, known bistatic geometry or coherent nodes. Do not enable geometric fusion on guard success alone. Next: characterize reference availability and source-confounding under bursty illumination; evaluate a feature validity contract that can distinguish absent reference from no motion, then only consider Doppler with a separately verified reference.
