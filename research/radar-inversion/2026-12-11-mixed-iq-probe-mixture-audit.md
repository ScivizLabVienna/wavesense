# Independent occupied-probe mixture calibration — 2026-12-11

## Question and method
Continue mixed-iq-empty-contrast (blob ff1e4b3115d689f57272c264068a8520ff1da768) with two independently surveyed hypothetical occupied calibration locations. Two orthogonal unresolved-in-feature tones, arbitrary phase, additive I/Q noise, fixed receiver gains. Average eight independent synthetic 64-sample blocks per receiver per empty/probe condition. Calibration RNG separate from target-window RNG. Fit a shared linear-power fraction w in [0,1] at grid spacing .01 from centered log-power attenuation of probe 1; probe 2 is held out from fitting. Abstain if fit or held-out centered RMS > .18 dB or endpoint model contrast leverage < .2 dB. Thresholds illustrative, not statistically calibrated. Baseline is fresh in the same simulated source mixture epoch, not a continuously available live reference. Source positions and attenuation kernel assumed known; real ambient source geometry and power ratios can vary by receiver. No source decoding, RF phase coherence or live reference monitor assumed. Weak-probe fixture intentionally puts probe 1 at z=9m, outside room, as a synthetic zero-leverage adversary, not a proposed physical placement.

Prediction for each receiver: -10 log10(w*10^(-A1/10)+(1-w)*10^(-A2/10)); A1,A2 sum positive synthetic link attenuation over candidate points. Centered clipped residual reused from prior contrast model. Guarded pursuit still requires three radar supports and uses unchanged radar shortlist. Fit/validation probes are not live truth. Model assumes equal nominal per-source received powers across receivers, modified by a shared 6dB change; common offset profiling does not resolve differential gain changes. Geometry shift changes source 2 from [9,2,2.2] to [7,4,2.2] for calibration and live. Hidden mixture switches +6 to -6 dB after probe calibration, without metadata revocation. Invalid source is explicitly flagged. Weak and geometry gates not oracle flags. Only one anonymous correlated source group considered.

## Reproduction
```sh
node research/radar-inversion/mixed-iq-probe-mixture.mjs > /tmp/probe.json
node -e 'const fs=require("fs"),a=JSON.parse(fs.readFileSync("/tmp/probe.json")),b=JSON.parse(fs.readFileSync("research/radar-inversion/mixed-iq-probe-mixture-results.json"));if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch")'
```
Parent heldout-receiver.mjs blob 9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6 is pinned by CLI. Core executed twice in V8 with identical JSON, and committed result retrieved and parsed. Node v22.16.0 available locally, but git ls-remote failed DNS resolution; independent Node entry point not executed. Initial script generator had a syntax error (nested template strings), corrected before testing/committing. 3,619 counted checks per execution plus internal invariants; 2,304 method/radius rows. Seeds 261231731+997*layout+179*regime_index, 3 layouts x 4 regimes x 2 frames x 6 conditions = 144 paired frame evaluations, 12 independent synthetic scenes; calibration shared across the two frames and some conditions, not 144 independent scenes. 324 target-frame instances across conditions (3 occupied regimes x 3 layouts x 2 frames x 3 targets x 6 = 324 target-frame instances across conditions; 54 unique paired target-frame instances). No confidence interval or physical claim.

## Results
F1 at 1.25m / 0.75m (pooled detection, not measured resolution):
| condition | fixed equal mixture contrast | calibrated probe fusion | probe accepted frames |
|---|---|---|---|
| nominal | 78.05 / 50.41% | 78.05 / 50.41% | 24/24 |
| +6dB mixture calibrated | 78.69 / 52.46% | 78.40 / 51.20% | 24/24 |
| hidden +6 to -6dB shift | 79.03 / 53.23% | 78.40 / 51.20% | 24/24 |
| geometry shift | 78.69 / 52.46% | 80.00 / 52.80% | 0/24 |
| weak probe | 78.05 / 50.41% | 80.00 / 52.80% | 0/24 |
| invalid | 80.00 / 52.80% | 80.00 / 52.80% | 0/24 |

Radar-only 80.00 / 52.80%, raw 17.07 / 6.50%, column 34.59 / 22.70% across all conditions. Mean fitted fraction .4992 nominal, .8042 +6 dB (ideal .7992). The calibrated spatial model does not improve localization even with accurate mixture fit. Probe validation catches this particular geometry mismatch, but cannot detect a hidden post-calibration mixture shift; 24/24 accepted. All 72 rejected frame-conditions exact radar fallback. Keep radar-only default. No promotion; no calibrated probabilities or live performance. Probe repeatability alone cannot certify unobserved positions; next test uncertainty-aware abstention against source mixtures varying by receiver and calibration epochs, with independent layout/probe sets.

## Primary sources and hardware interface
Vendor: https://www.waveshare.com/wiki/HMMD_mmWave_Sensor — search extract confirms debug header AA BF 10 14, Doppler-major 20 x 16 x 4-byte amplitude-squared payload, tail FD FC FB FA. Nominal .7m gates from previous working assumption and unofficial library https://github.com/2Grey/s3km1110; full vendor page inaccessible for .7m check this run. Actual board protocol, byte order, Doppler mapping and timing remain unverified. 1288 bytes at 115200 8N1 gives theoretical 8.94 frames/s only.
Lee, Berberidis, Giannakis (2018), Adaptive Bayesian Radio Tomography, https://arxiv.org/abs/1804.02084 — author abstract confirms heterogeneous propagation and informative measurement selection; does not validate our two-source mixture or probes.
Yiğitler et al. (2016), Detector Based Radio Tomographic Imaging, https://arxiv.org/abs/1604.03083 — backprojection on dense measured links; not proof of ESP geometry.
PR #1 still reports USB bridge diagnostics, no verified radar UART activity/concurrent SDR. Issue #3 reviewed. Request repeated anonymous per-band empty and independently surveyed occupied probe summaries across configuration epochs, actual gain settings, acquisition intervals, sequence/clip/gap/overflow; source-mixture changes require revocation or revalidation. No raw or identifiers in repository, no TX.
