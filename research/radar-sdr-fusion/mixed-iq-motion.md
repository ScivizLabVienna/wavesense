# Single mixed-IQ room-motion diagnostic — 2026-12-11

## Outcome

Negative transfer under unmodeled illumination and gain changes. This tests a narrower, non-geometric task than the previous tensor+IQ spatial hypothesis and reference-assisted Doppler audits: whether reference-free mixed-IQ power fluctuations improve a binary room-motion probability. It cannot establish people count, location, occupancy, velocity, or stationary-person detection. Neither motion probability nor a low motion probability is a spatial occupancy probability.

## Reproduce

```sh
node research/radar-sdr-fusion/mixed-iq-motion.mjs > /tmp/mixed-iq-motion.json
diff -u research/radar-sdr-fusion/mixed-iq-motion-results.json /tmp/mixed-iq-motion.json
```

[Implementation and results commit](https://github.com/ScivizLabVienna/wavesense/commit/9d25691760a89613541c25577a3924b7097f1ac1). Seed 261211903; 96 fitting, 96 tuning and 1080 held-out sessions, two windows each. 11,784 synthetic radar tensors and 9,603,072 complex quantized samples across all partitions per execution. 43,792 counted checks and 576 exact guard-fallback checks, including 64 scalar multiplicative ambiguity checks. Two executions of the original JS computational function were identical; independent Node CLI reproduction and elapsed-time benchmarks were not performed. Counts are operation/workload indicators, not hardware performance. No raw personal data or physical acquisition.

## Model

Nominal five paired nodes in 10x10m room, one elevated. Radar 20x16 power tensors, 0.7m nominal gates, assumed 0.2m/s Doppler spacing; independent noisy empty-background estimate per session. Radar feature is mean across >=3 available nodes of positive background-subtracted off-zero Doppler energy, after a fixed per-bin margin. This intentionally simple baseline is NOT the strongest radar inversion/tracker, and the known synthetic background family is optimistic. Radar peak time is at window start while IQ integrates over the following 0.75s; room-motion label is constant over that window. No geometric registration is evaluated.

Two hypothetical ambient sources contribute independent random QPSK symbols to each receiver's **single** complex mixture. A static complex term plus echoes with exact bistatic path changes at lambda=.125m models each channel. Static phases persist within each session, source weights can burst, local gain can step, stationary or empty scenes may contain unrelated dynamic multipath. Samples are quantized CS16, 48 per synthetic tile, 16 tiles at 50ms spacing; these are reduced synthetic symbol samples, not an actual zsdr sample rate, packet model or verified capture continuity. Source symbols independently drawn across receivers rather than synchronized copies; correlated burst envelopes are shared. No demodulation, separate reference, CFO pilot, cross-node RF phase or transmitter operation. Feature extractor uses log tile power, within-node variance and variance after subtracting the per-tile median of centered log powers across receivers. Both features enter classifier; not an isolated contrast-only ablation. Common median subtraction assumes nominally aligned tiles, not demonstrated on hardware. Clock regime flags an uncertain clock but does not inject a true asynchronous shift. Declared gain and clock flags are fixture inputs, not estimated by the model. Expiry is absolute, equality fails; revocation at second epoch; these are local metadata checks only, not delivered network controls.

Three labels: empty and stationary (negative motion), moving (positive). Clean, weak radar, slow and two-person modes used for fitting/tuning only; all 15 modes held out with distinct seeds, 24 sessions per label per mode. Logistic models independently fitted with standardization and L2 coefficient penalty. Guarded posterior blends radar and joint model by alpha selected on tuning Brier loss from [0,.25,.5,.75,1]; selected 1. Naive uses all available SDR, guard excludes invalid links, requires >=3 eligible links and radar available; no eligible SDR returns exact radar probability. No radar => fused unknown. SDR-only reports room-motion diagnostic even on radar outage, not geometry. The SDR-only comparator is not independently gated, and comparing coverage requires common subsets.

## Paired held-out results

On all 2016 radar-available frames, all four classifiers had complete matched coverage. F1 uses p>=0.5. Brier and five-bin ECE lower is better; class balance is artificial (one-third moving), no physical probability calibration.

| Model | TP | FP | FN | F1 | Brier | ECE |
|---|---:|---:|---:|---:|---:|---:|
| Radar |389|177|283|.6284|.1683|.0758|
| SDR-only |668|576|4|.6973|.2890|.3017|
| Naive |668|576|4|.6973|.2888|.3030|
| Guarded |609|505|63|.6820|.2737|.2693|

Clean/weak/two synthetic regimes have perfect SDR/joint classification at this threshold; slow regime misses four. This apparent gain is brittle. Guarded classifier produces 96/96 false alarms on negative frames in each of multipath, common burst, independent burst, hidden gain and hidden source movement regimes; training Brier tuning had no such nuisance examples. Median contrast did not rescue the learned combination. Declared gain/clock restore exact radar scores; expiry/revocation restore radar in second epoch. 144 radar-outage frames withheld by all radar/fused methods, while SDR-only issues a diagnostic; do not score withholding as a true negative. The F1 improvement comes from near-universal positive predictions in stress conditions, while calibration and false alarm rates worsen. No production promotion. Per-regime counts, reliability bins, coefficients and unknown counts in JSON. No bootstrap confidence interval; two frames per session correlated. Exact ambiguity regression demonstrates that scalar amplitude changes in the channel can be reproduced by gain changes with identical complex samples (conditional one-source model). This cannot be resolved by a clever classifier alone.

Replay example is a diagnostic-only record with explicit synthetic flag, no geometric cells, eligible groups and original deadline; revoked example emits no SDR groups, no deadline and exact radar fallback. It is not a wire-compatible TouchDesigner scene packet, does not renew leases, and does not invalidate historical track state. Next: isolate variance versus contrast, test nuisance-aware fitting on disjoint perturbation families, inject real tile timing shifts, add per-node gain/illumination uncertainty and calibration-support abstention. Compare against strongest radar track baseline before any promotion. No claims of physical motion accuracy, spatial probabilities, real-time latency or hardware validation.

## Cross-track and source verification

Reviewed main README, HANDOVER and research index at 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8; own README, joint calibration and reference Doppler sources/reports/results. Radar inversion e77ffc2990556a64d8c867b354c8f3b1075faca6 (common-offset profiling); temporal 9aa1035c4a8646121f512f03c0c0d349d0a7b61b (mixed-IQ factorial negative transfer); SDR cc75ccabb65a1e72098af000b5041c88804e5e42 (drift compatibility does not identify source); visualization 6dad088ccfb254ea7739a3b24f00504a78be0341 (atomic reissue and original lease); literature ee0517608f61a5f94326d70ccaa340f7c6e8e2f5 (source identifiability/conditional confidence). Hardware PR #1 at 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d and #3: synthetic paired-node contract now available; USB diagnostic only, concurrent radar UART and SDR unverified. Contract preserves null acquisition/time uncertainty and independent sequence/boot/epoch; this diagnostic does not establish those values. No modifications to other branches.

Primary sources checked: Wilson and Patwari author preprint https://arxiv.org/abs/0909.5417 motivates motion-induced link-power variance, but their known multi-link setup is not our mixed ambient source case. Upstream https://github.com/cyber-murmel/esp-sdr-zephyr/blob/main/doc/radio/gain.md and https://github.com/cyber-murmel/esp-sdr-zephyr/blob/main/doc/hardware-quirks.md document potential loss of forced RX gain; no occurrence rate extrapolated. No paper algorithm reproduced. Vendor debug format inherited from prior audit, not independently reverified this increment.

Keep production geometric fusion disabled. No TX, no Wi-Fi CSI.
