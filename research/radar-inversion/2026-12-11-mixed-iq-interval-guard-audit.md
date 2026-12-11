# Uncertainty-aware candidate-set abstention — 2026-12-11

## Change
Continue the previous independently fitted two-tone mixture experiment, with new seeds 261241783+997*layout+179*regime_index. Preserve the radar-only sparse pursuit and three-receiver support gate. Compare the probe-calibrated proposal with the radar candidate set after pursuit, rather than treating SDR as an independently measured position. Two additional guards require an unchanged target count, a changed candidate set, and valid occupied-probe calibration. Both fall back exactly to radar when rejected.

1. Common-mixture consensus: compute clipped squared pairwise log-power contrast loss (scale .5 dB, cap 4) for radar and proposed candidate sets under each of 15 assumed models: shared power fraction w in {0,.25,.5,.75,1}, link width in {.45,.65,1.0} m. Accept only if the loss decrease exceeds .02 under every discrete model.
2. Independent-mixture interval: for each of the same three widths, allow each receiver's mixture fraction anywhere in [0,1] and independent additive residual gain error in [-.3,.3] dB. The predicted log-power attenuation lies between its two single-source endpoints because mixing linear powers is monotonic. Pairwise contrast cancels a common offset; difference intervals use endpoint subtraction and ±.6 dB for differential gain. Bound each clipped squared pair residual by its minimum and maximum over the interval, average, and accept only when the radar loss lower bound exceeds the proposal upper bound by .02 for all widths. This conservative comparison allows independently adverse uncertainty for both hypotheses and ignores correlation across pairwise contrasts; it may be much too loose. It is a loss bound conditional on the specified model class, not a localization guarantee or confidence interval. Widths are discrete, not a continuous width bound, and source geometry, signed fading, measurement noise outside the gain budget and other unknowns are not covered.

New node_mix condition: alternating receiver-specific +6/-6 dB relative source power changes after nominal calibration. Normalize nominal total source power in linear units before applying attenuation, so this is not merely a common received-power shift. Actual ambient source powers may differ independently and cannot yet be estimated from the hardware. Source geometry, equal nominal receiver mixture, additive attenuation, source count and probe positions remain synthetic assumptions. No raw I/Q from people or physical radar observations.

## Reproduction
```sh
node research/radar-inversion/mixed-iq-interval-guard.mjs > /tmp/interval.json
node -e 'const fs=require("fs"),a=JSON.parse(fs.readFileSync("/tmp/interval.json")),b=JSON.parse(fs.readFileSync("research/radar-inversion/mixed-iq-interval-guard-results.json"));if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch")'
```
Pinned parent blobs 15d5b28319bf48b6f3b686197d13987947313a13 and 9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6. Core V8 execution twice with identical complete results, then re-fetch committed sources/results and replay a third time with exact JSON equality. CLI Node v22.16.0 exists, but independent CLI test still blocked by GitHub DNS resolution in local container. 4,915 counted suite checks plus 729 deterministic interval-containment cases per run, additional internal invariants. 12 fresh independent synthetic scenes, 3 layouts x 4 regimes x 2 frames x 7 conditions = 168 paired frame-condition evaluations; 3,360 method/radius rows. Not 168 independent scenes. No statistical confidence interval.

Positive mathematical control separately executed in V8: extract function bounds through robustGate from committed script (from the substring beginning " function bounds(" to before " // Exhaustive finite"). Set sensors [[10,5,1],[0,0,1],[10,0,1],[10,10,1],[0,10,1]], source a=a2=[0,5,1], proposal points [2,5,1],[2.2,5,1],[2.4,5,1], radar points [2,1,2.7],[2.2,1,2.7],[2.4,1,2.7] (wrap each point as {p:point}). Set source.values=bounds(proposal,source,sensors,.65).map(a=>a[0]). robustGate(base,proposal,source,sensors) returns {consensus:true,interval:true}. Deliberately degenerate colocated sources and tightly spaced points violate realistic pursuit separation; unit test of nontrivial gate acceptance only, not a scene or hardware test.

## Results
Pooled detection F1 at 1.25m / 0.75m:
| condition | fixed equal mixture contrast | probe-calibrated | consensus & interval |
|---|---:|---:|---:|
| nominal | 68.25 / 50.79% | 69.29 / 51.97% | 68.75 / 50.00% |
| calibrated +6dB | 70.31 / 51.56% | 68.25 / 52.38% | 68.75 / 50.00% |
| hidden mixture shift | 69.29 / 53.54% | 68.75 / 51.56% | 68.75 / 50.00% |
| geometry shift | 68.22 / 49.61% | 68.75 / 50.00% | 68.75 / 50.00% |
| weak probe | 68.25 / 50.79% | 68.75 / 50.00% | 68.75 / 50.00% |
| per-node mixture shift | 69.77 / 51.16% | 69.77 / 51.16% | 68.75 / 50.00% |
| invalid | 68.75 / 50.00% | 68.75 / 50.00% | 68.75 / 50.00% |

Raw baseline 12.20 / 2.44%; height-column baseline 32.97 / 21.98%; radar sparse baseline 68.75 / 50.00%. Both new guards reject all 23 changed probe proposals, including all six nominal changes. Exact radar fallback throughout. Negative result: this degree of assumed model uncertainty eliminates spatial contribution entirely; cannot interpret equal radar F1 as successful fusion. Same-count restriction is a design decision, not a measured physical constraint; not separately ablated. No need to promote either guard. Next useful increment: independently constrain per-receiver source-mixture/propagation uncertainty using frequency-resolved anonymous aggregate features and repeatability across sessions; alternatively retain SDR only as nonspatial context until meaningful spatial constraints emerge. Never relax bounds solely to improve this test set.

## Sources and coordination
Vendor Waveshare HMMD mmWave Sensor wiki https://www.waveshare.com/wiki/HMMD_mmWave_Sensor verified today: 16 range gates, 20 Doppler values, four bytes amplitude-squared each, header AA BF 10 14, tail FD FC FB FA; nominal gate length .7 m and default 115200 baud. 1288 bytes at 8N1 yields theoretical 8.94 frames/s ceiling, not acquisition throughput. Actual hardware, mapping and units unverified.
Lee, Berberidis, Giannakis (2018), Adaptive Bayesian Radio Tomography, https://arxiv.org/abs/1804.02084 — primary author abstract confirms heterogeneous propagation and adaptive measurement selection; no evidence for our interval bounds or ESP source separation.
Main at initial and post-replay read: 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8. Issue #3 and draft hardware PR #1 reviewed; PR head 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d, USB diagnostics only, no verified radar UART activity/concurrent SDR. Need anonymous per-band power/noise repeatability, gain/config epochs, actual sample intervals and gaps/clip/overflow, calibrated perturbations at independent surveyed locations, held-out source changes. No payload decoding, identifiers, private recordings, hardware throughput claim or TX. Branch-local experiment only.
