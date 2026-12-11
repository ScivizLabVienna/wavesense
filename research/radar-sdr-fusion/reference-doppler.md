# Reference-assisted Doppler conditional velocity audit — 2026-12-11

## Scope and reproducibility

This is a new synthetic subproblem, not a replacement for the prior joint spatial hypothesis experiment. The radar range profile proposes up to two positions and fixes count/geometry for all comparators. Evaluate velocity only on one-to-one radar matches within 1.25 m. SDR-only here is **conditional on radar positions**, not an independent detector. No velocity output without radar support. This isolates velocity transfer while retaining false detections and unknown frames. All methods use identical positions and matching, so detection metrics cannot improve by construction.

```sh
node research/radar-sdr-fusion/reference-doppler.mjs > /tmp/reference-doppler.json
diff -u research/radar-sdr-fusion/reference-doppler-results.json /tmp/reference-doppler.json
```

Seed 261211902. 32 disjoint calibration sessions, 170 held-out synthetic sessions (680 frames, 17 regimes). Two direct JS executions of corrected source identical; Node CLI not independently run. Per execution: 1604 explicit assertions, 3770 synthetic 20x16 tensors, 1551360 quantized complex samples, 137416 joint velocity hypotheses, 756 exact velocity-choice fallback checks. No timing/throughput claim. 300 one-metre position candidates; 25 horizontal velocity candidates at .4 m/s increments. No actual 3D velocity validation.

Radar: Doppler-major 20×16 synthetic power, .7 m range gates and assumed .2 m/s Doppler bins. Known synthetic background deliberately optimistic; multipath, noise and disturbed empty included. Greedy signed range-profile residual pursuit, then velocity template correlation and two-target overlap penalty. No actual wire bytes, antenna gain, Doppler mapping or measured range resolution.

SDR: 96 complex samples at **64 Hz effective slow-time**, 1.5 s window, NOT actual zsdr raw RF sample rate or a claimed front-end. Two hypothetical independently identifiable sources and five paired receivers. At each sample a random QPSK phasor drives an independently accessible noisy reference and a surveillance mixture with direct term plus target echo phasors. Echo phase follows exact bistatic path changes at lambda=.125 m with constant target velocity, independent target phases and local common CFO plus differential residual. Quantize both channels to CS16, form regularized local reference-conjugate product, derotate by a simulated independent residual-CFO pilot estimate (injected noisy scalar, NOT a measured estimator), Hann periodogram after weighted DC removal. A real single ESP observation does not establish access to this reference or a coherent slow-time series; no waveform separation, wideband delay processing or physical capture. No cross-node phase, direct SDR ranging, Wi-Fi CSI, TX or payloads. Bistatic Doppler prediction is negative path derivative / wavelength, using surveyed hypothetical source and estimated radar position. Near-zero predicted Doppler is not scored; stationary sensing must come from radar. Long coherent window uses future samples around center in this offline audit, so not causal or low latency.

Guarded score averages bounded log spectral evidence across one selected source group, with local reference power, coverage, clipping, pilot magnitude, declared time uncertainty, absolute deadline and revocation tests; switch hysteresis and one-frame warmup. No source discovery; common or hidden mismatch can pass. Correlated gain is stressed through clipping and shared amplitude change, not a calibrated covariance model. Naive uses all available links without gates; both score peaks, not normalized probability densities. Two predicted echoes can reuse the same observed peak; unresolved collision is a limitation. Calibration picks weight from [0,.125,.25,.5,1,2] minimizing matched velocity MSE, independently for naive/guarded. Fixed naive and guarded .5 ablations report the risk of imposing a nonzero SDR contribution. SDR-conditional comparator withholds velocity when no observed links; its RMSE then uses a different coverage subset and is not directly comparable without paired coverage matching. Test includes explicit full radar outage, dropout, stationary, empty disturbed, hidden source movement, hidden residual CFO, burst availability, clock, reference switch, expiry and revocation. Absolute expiry at equality is checked. Revocation is local fixture metadata, not transport delivery. No spatial probability calibration or geometry improvement claim.

## Held-out results

Radar-conditioned positions: TP 565, FP 146, FN 555, unknown frames 40, empty false-alarm frames 0. All comparators identical on these detection counts.

| Method | Matched velocity RMSE m/s | Velocity evaluated | Velocity withheld | Errors >.5 m/s | Stationary false motion |
|---|---:|---:|---:|---:|---:|
| radar | 0.1650 | 565 | 0 | 0 | 0/27 |
| sdr_conditional | 0.6532 | 524 | 41 | 199 | 27/27 |
| naive | 0.1754 | 565 | 0 | 1 | 0/27 |
| naive_fixed | 0.1819 | 565 | 0 | 1 | 0/27 |
| guarded | 0.1650 | 565 | 0 | 0 | 0/27 |
| guarded_fixed | 0.1785 | 565 | 0 | 1 | 0/27 |

Calibration selected naive weight 0.25, guarded 0. Session-cluster paired bootstrap (1000 draws, seed 271911, unstratified) guarded minus radar RMSE 95% percentile interval [0.0000, 0.0000] m/s. If selected weight is zero, this interval is identically zero by construction, not evidence of equivalent nonzero fusion. Synthetic regime family overlap, not physical generalization. See per-regime metrics and calibration curves in JSON. Position/count held constant; unknown cells remain unknown. No probability calibration attempted on this conditional velocity score. Illustrative replay explicitly non-admissible with missing dependency generation; adopt visualization generation barrier before actual replay, no re-stamping old evidence.

### Correction to first committed version

First commit 919006c0e9e84847313ed0f571cc91eb7f2ecc45 used .25 s center displacement for .5 s epoch intervals, and forced an arbitrary velocity on the conditional SDR comparator when no links were present. Corrected to .5 s displacement, explicit centered acquisition interval (end minus 750 ms), velocity withholding on absent links, and a fixed naive .5 comparator. Synthetic windows overlap in nominal time but are independently generated, not continuous I/Q; no temporal tracking claim. Age bounds remain injected rather than estimated, and do not account for intra-window target acceleration. This correction supersedes the first metrics.

## Coordination and sources

Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README/HANDOVER/index and previous fusion experiment reviewed. Pinned latest heads: radar-inversion bb9e60b268c954ce8ca923ac5d1b9c8a1ca09f25 (common gain can harm joint ranking); temporal 0006f82bf48aedc0a19346c5adb94313605abe6e (small F1 gain not robust, identity changes); SDR e652a4d32b66653a5198efd6244e5a2d76cb9f83 (frequency correlation fails to establish identity); visualization 8c13258239396d8f45edb753d52da5b7a2a77ec3 (generation fence, not instantaneous remote invalidation); literature ac37c97ccfd95e0b160e43fb4f75eb4da71591fa (mixed-band assignment ambiguity). Hardware PR #1 head 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d now has synthetic paired envelope; physical UART/SDR concurrence remains unverified. Next test actual mixed-channel reference feasibility in offline signals, radar position/velocity joint hypothesis uncertainty and explicit generation/lease replay. No production promotion or main merge this increment.

Primary sources checked: [Waveshare HMMD Debug Mode](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) specifies Doppler-major 20×16 squared amplitude payload, 0.7m nominal gates, 115200 baud default (1288 bytes at assumed 8N1 -> 111.8ms wire floor, not actual rate). [Luo et al., Echo-coexisting reference channel processing for target detection in passive bistatic radar](https://doi.org/10.1038/s41598-026-39039-9), publisher mathematical model checked, separate reference and surveillance both include echoes and noise; our independent clean reference is optimistic, not a demonstration of their algorithm. [zsdr pinned protocol](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_proto.h) via SDR track; no hardware tested. 
