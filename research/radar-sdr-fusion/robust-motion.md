# Worst-regime calibration of mixed-IQ motion corrections (2026-12-11)

**Synthetic only. No spatial geometry, no physical accuracy, no TX, no Wi-Fi CSI.** Follow-up to overlap-motion.mjs, pinned at 4c8f78a3bf08b003ec949a91a243dd159a6cf498. This tests whether asymmetric shrinkage of SDR-induced probability corrections can prevent negative transfer without using nuisance labels at inference. Radar-only remains production default. No change to existing replay contracts or baseline runtime.

## Reproduce

```sh
node research/radar-sdr-fusion/robust-motion.mjs > /tmp/robust-motion.json
diff -u research/radar-sdr-fusion/robust-motion-results.json /tmp/robust-motion.json
```

Standalone derivative, new seed 261212531; fresh fit/tune/test/stress session banks 168/168/630/570, two correlated windows each. Fit and ordinary tuning use original seven nuisance families; stress tuning uses all original families (except no radar-available rows for outage). Test includes two unseen compound regimes combining hidden 0–100 ms offsets with hidden moving source or multipath. Both test and stress seeds disjoint. All methods use the same generator, same radar model and paired evaluation. No nuisance labels provided at inference; used only to score stress calibration. Same inherited synthetic five 20x16 power tensors, single-mixture CS16 reduced tiles, idealized background, independent QPSK symbols, nominal point-like tile time. These are not measurements. See overlap-motion.md for model and timing limitations. Inherits abstract lease and unknown-state checks; not an integration with live transport.

49 predeclared up/down blend policies (0,.025,.05,.1,.25,.5,1). Pooled stress minimizes mean paired Brier difference; strict requires every known stress regime's mean paired Brier and negative-window false-positive-rate differences <=0; tolerant permits +.005 Brier and +.02 FPR (arbitrary research tolerances, not acceptance thresholds). Choose minimum pooled delta among feasible policies with smaller total weight breaking ties. Zero correction always feasible, exact fallback. Prior guard uses original seven-family tuning. No formal distribution-free guarantee or simultaneous bounds; finite groups are known synthetic nuisance cases. 600 deterministic paired session bootstrap draws per method, descriptive pooled intervals (not simultaneous, not generalization guarantees); only radar-available sessions with both windows included. Group shifts motivated by Sagawa et al., ICLR 2020, https://openreview.net/forum?id=ryxGuJrFvS (not an implementation of their neural DRO); vendor tensor shape verified against https://www.waveshare.com/wiki/HMMD_mmWave_Sensor ; actual hardware firmware mapping remains unknown.

Two exact V8 core executions, 51.27 and 49.33 s including generation/calibration/scoring (sandbox wall time, not per-frame benchmark); independent Node CLI not executed. 14580 tensors, 11658240 complex samples, 584662 counted checks, 1448 exact fallback comparisons (four per applicable frame, not independent observations). Results include group metrics and descriptive session bootstrap.

## Results

Selected stress policies: {"pooled":{"up":0.025,"down":1,"pooledDelta":-0.016052854196413086,"maxDelta":0.004133553507604732,"maxFpDelta":0.05},"strict":{"up":0,"down":1,"pooledDelta":-0.01602194988346863,"maxDelta":0,"maxFpDelta":0},"tolerant":{"up":0,"down":1,"pooledDelta":-0.01602194988346863,"maxDelta":0,"maxFpDelta":0}}. Ordinary tuning alpha 1.

| Arm | FP | FN | Brier | ECE | F1 |
|---|---:|---:|---:|---:|---:|
| radar | 87 | 182 | 0.16652 | 0.03601 | 0.61844 |
| sdr | 280 | 260 | 0.22905 | 0.10527 | 0.34146 |
| naive | 147 | 161 | 0.17594 | 0.07157 | 0.60814 |
| guarded | 241 | 118 | 0.23692 | 0.15516 | 0.61105 |
| guarded_full | 241 | 118 | 0.23692 | 0.15516 | 0.61105 |
| stress_pooled | 74 | 182 | 0.15059 | 0.01218 | 0.63006 |
| stress_strict | 69 | 182 | 0.15030 | 0.01103 | 0.63464 |
| stress_tolerant | 69 | 182 | 0.15030 | 0.01103 | 0.63464 |

| Regime | Radar Brier | Prior guard | Stress pooled | Stress tolerant | FP radar/prior/tolerant |
|---|---:|---:|---:|---:|---:|
| common_burst | 0.17711 | 0.10485 | 0.15010 | 0.15144 | 0/0/0 |
| known_offset | 0.15246 | 0.09399 | 0.12588 | 0.12685 | 3/0/0 |
| hidden_offset | 0.13878 | 0.63140 | 0.14015 | 0.13878 | 3/40/3 |
| multipath | 0.24842 | 0.50944 | 0.25266 | 0.24842 | 24/40/24 |
| hidden_move | 0.16712 | 0.34960 | 0.16749 | 0.16712 | 2/32/2 |
| hidden_offset_move | 0.10743 | 0.62477 | 0.10967 | 0.10743 | 3/40/3 |
| hidden_offset_multipath | 0.24885 | 0.65636 | 0.25468 | 0.24885 | 24/40/24 |
| expiry | 0.10600 | 0.07180 | 0.08550 | 0.08592 | 0/0/0 |
| revocation | 0.14780 | 0.11183 | 0.12781 | 0.12827 | 3/1/1 |

Paired session bootstrap delta Brier (negative better): {"naive":{"sessions":600,"mean":0.009425093739822156,"lo":0.002852828583313151,"hi":0.016828317401081393},"guarded":{"sessions":600,"mean":0.07040253816494008,"lo":0.04738665570791349,"hi":0.09195715158753469},"stress_pooled":{"sessions":600,"mean":-0.015926853067067082,"lo":-0.019005383193515166,"hi":-0.013052986070266295},"stress_strict":{"sessions":600,"mean":-0.01621923274335319,"lo":-0.0193546297949424,"hi":-0.013374550048927064},"stress_tolerant":{"sessions":600,"mean":-0.01621923274335319,"lo":-0.01915990628958251,"hi":-0.013705523476350828}}.

Do not infer spatial accuracy from room-motion labels; stationary targets are negative motion, not empty occupancy. Even zero empirical stress regret cannot prove future safety. Compound nuisances are only two examples; arbitrary hidden gain/source/clock changes remain nonidentifiable. Unknown radar remains unknown; SDR diagnostics must not be interpreted as geometry. Next: use region-scoped independently probed fingerprints with disjoint held-out positions and sessions, exact cell-local retraction, comparison against stronger inversion; no continuously available probe assumption.

## Cross-track audit

Pinned radar inversion ebc73fd3e7c53ad83ffb94211b9231def1bc1974 (occupied probe mixture: hidden shift escapes gate); temporal 833976f6b48473d80dc3fe95f1607de32931a1ea (timing fragile); SDR 42080700174108b5e097359e81e03350505da825 (partial-node anonymous association not identity); visualization 9eff87a72f6344d49798d50ee116560af44c7757 (fragmentation tradeoff, whole atomic default); literature 3305e7d9bb8a00f360b310a71f0c3c77de85c45b (regional probe-blind warp). Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8. Hardware 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d has synthetic paired envelope with explicit unknown acquisition/clock fields; no verified concurrent physical acquisition. PR #5 remains open; no automatic merge. Issue #3 coordination.
