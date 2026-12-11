# Iteration 4 — gain and illumination confounding
Date: 2026-12-10. No hardware connected, no RF transmission, no recording of real signals.

## Starting state and primary source
Read main README and all three docs (research, acquisition-calibration, experiment-log), main SDR reference experiment at main head 3efda8f044debbe084c0c3d35eeb414593bced9f; read branch README, gap-aware feature implementation/results and previous clock calibration code/audit at SDR branch head 3ec15cd27b2b0dd843002f887e535fd98176624e.

The pinned upstream [gain documentation](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md) (blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa) reports occasional loss of forced gain, large quiet-band AGC excursions (up to 30 dB in their link tests), periodic gain re-forcing and associated possible sample gaps. It also reports a receiver floor downstream of the gain stage in a specific upstream bench configuration. Neither its amplitude nor its applicability to our configured USB mode has been independently measured. Its fixed-gain API depends on RFTEST on S3; documentation says disabling RFTEST leaves hardware AGC only. A fixed-gain setting is therefore not a sufficient calibration or proof of RX-only behavior. Do not enable transmission to solve this.
Primary paper context: [Kaltiokallio et al., A Fade Level-based Spatial Model for Radio Tomographic Imaging, DOI 10.1109/TMC.2013.158](https://doi.org/10.1109/TMC.2013.158), [author lab manuscript](https://span.ece.utah.edu/uploads/TMC-2012-10-0498.R1-main.pdf), published online December 2013. The abstract identifies link-specific, sign-dependent RSS changes under multipath. This motivates testing both signs, not transferring their localization accuracy or assuming our ambient source geometry.

## Hypothesis and identifiability
Hypothetical simultaneous signal-band and reference-band powers at node i:
- S_i = G_i A_i T H_i + F_i
- R_i = G_i B_i C + F_i
where G is receiver power gain, A and B stationary per-node baseline powers, T shared source-power factor, H target-dependent signal perturbation, C shared reference-band contamination factor, F illustrative post-gain floor. All terms linear power. Independent multiplicative observation noise is applied afterward. This is a feature-level thought experiment, not a radio channel or DSP simulation.
If F=0 and the reference is stable, baseline-relative dB(S/R) cancels scalar G. Subtracting the across-node median cancels a shared additive dB perturbation (T or C) while retaining contrast from a minority of affected nodes. However, an identical change H on all receivers is indistinguishable from T and is erased. With a substantial post-gain floor, cancellation of receiver gain fails. An unresolved mixed source or node-specific reference contamination is not covered by this argument. Do not interpret residuals as probabilities, Doppler, range or target locations.

## Reproduce
From repository root: 
```sh
node research/sdr-sensing/power-confounding.mjs
```
The exact experiment function was executed in a JavaScript runtime before committing; the Node CLI wrapper was not independently run. Seed 6121014 for 1000 clean calibration windows (500 baseline, 500 threshold); seed 6121015 for 2400 independent held-out windows per case, half active, half inactive. Seven paired scenarios, 16,800 windows across conditions (shared random draws, not 16,800 independent scenes). A single affected node gets signed 2–4 dB target perturbation, except the common-change negative control where all nodes receive it. Independent observation jitter 0.2 dB std; illustrative transmitter and gain fluctuations 3 dB std. Reference input nominal 0.02 in units where signal nominal 1; floor case adds 0.02 to both bands. Floor and amplitude parameters are arbitrary. No clipping, loss, clock errors, temporal correlation or geometric propagation. All methods use the same test observations, max absolute baseline-relative residual, separate quiet-calibration 99th percentile threshold per method. No held-out tuning. Code abstains if any node is invalid or either band is nonpositive; no missing-data benchmark. All ten assertions passed.

| Held-out condition | Raw false alarm | Spatial median false alarm | Ratio false alarm | Ratio + median false alarm | Ratio + median recall |
|---|---:|---:|---:|---:|---:|
| Clean | 0.75% | 2.17% | 0.92% | 0.83% | 100% |
| Shared illumination only | 89.17% | 2.17% | 85.58% | 0.83% | 100% |
| Independent gain only | 99.92% | 99.83% | 0.92% | 0.83% | 100% |
| Both, ideal proxy | 100% | 99.83% | 85.58% | 0.83% | 100% |
| Both, post-gain floor | 100% | 99.83% | 99.17% | 94.33% | 98.83% |
| Both, shared proxy contamination | 100% | 99.83% | 91.50% | 0.83% | 100% |
| Both, common target change | 100% | 99.83% | 85.58% | 0.83% | 0.92% |

See [full results](power-confounding-results.json). High recall with nearly 100% false alarms is useless. The matched case success is algebraically built into the fixture; it is a sanity check, not an estimate of actual sensing quality. Shared proxy contamination case removes only the identical contamination simulated across all nodes. No real-time computation or acquisition benchmark.

## Decision and physical falsification protocol
Keep ordinary gap-aware power and gain metadata as diagnostics, not calibrated motion observations. Do not enable normalized power as a fusion constraint until an actual suitable simultaneous reference band is found in the narrow usable bandwidth. For each receiver, use a receive-only authorized source or conducted/shielded independent reference to estimate signal/reference gain response and post-gain floor over permitted gain states; verify no TX and inspect actual build flags and capture gaps. Record only aggregate features and local private data. Compare held-out empty-room false alarms across sessions, separately with ambient traffic and gain transitions. Check reference stability, DC/CFO leakage and compression, and node-specific contamination. Validate synchronized window overlap using independently calibrated clocks. If gain normalization fails, flag invalid evidence, not zero motion. Test broad and localized target perturbations and changed room configurations; the common-mode residual alone cannot distinguish shared shadowing from illumination. Only then assess incremental benefit over radar-only tracking. Next: executable gap-aware spectral-band extraction and contamination/leakage quality tests, conditional on identified usable band; no assumed reference availability.
