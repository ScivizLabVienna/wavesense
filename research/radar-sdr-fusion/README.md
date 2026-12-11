# Radar–SDR fusion

First increment, 2026-12-11. Radar ranges and noncoherent SDR link attenuation are combined in a bounded robust score on a shared 3D candidate grid. SDR is NOT treated as a range sensor. This is a standalone synthetic single-target experiment, not the existing radar tensor pipeline or a hardware test.

Run from repository root: `node research/radar-sdr-fusion/noncoherent-fusion.mjs`. Seed 6121106; 240 paired trials per condition; 2400 cells. The computational function was executed twice in the available JavaScript runtime; outputs were identical. Independent Node CLI execution has not been verified.

Assumptions: two known, separable authorized illuminators and five surveyed receive-only SDR nodes; five radars, one elevated; simulated 0.7 m quantized range, occasional radar dropout. Each SDR feature is a synthetic attenuation proxy in dB using an exponential of excess path length, NOT a measured delay; real RF links can increase/decrease in power and require calibrated maps. No coherent combination across receivers or bands. No transmitter firmware or raw personal data. Model mismatch, missing links and common-mode offset explicitly tested. Validity flags are assumed inputs from independent calibration/reference metadata, not oracle position; the common-mode flag is injected, not estimated by an implemented detector. Robust clipped score and fixed weight are provisional, not calibrated probabilities. Unflagged mismatch deliberately stays eligible.

See [results](noncoherent-fusion-results.json). Always retain radar-only fallback. Next: use actual synthetic radar power tensors from temporal fusion, raw-I/Q-derived features or calibrated proxy with independent reference availability, multi-target scenarios, stationary and empty-room controls, asynchronous clock intervals and stale/revoked evidence. Train calibration only on separate sessions; test on held-out geometry and multipath. Evaluate incremental gain and failure modes versus radar-only; no physical accuracy or live throughput claims. Keep geometric SDR fusion disabled in production until real captures validate the model. 

## Increment 2 — joint multi-target hypothesis calibration

[Audit and reproduction](joint-hypothesis-calibration.md) · [code](joint-hypothesis-calibration.mjs) · [results and diagnostic replay](joint-hypothesis-calibration-results.json). First tensor + synthetic quantized I/Q comparison on this branch. Guarded F1 79.64% versus radar 79.05%, naive 81.66%; hidden emitter movement harms guarded detection. Conditional hypothesis weights are not calibrated occupancy, keep production geometry disabled.

## Increment 3 — reference-assisted Doppler

[Audit](reference-doppler.md) · [code](reference-doppler.mjs) · [results](reference-doppler-results.json). Conditional velocity experiment at fixed radar-derived locations; no standalone SDR localization or physical reference access established. Radar RMSE 0.1650 m/s, calibrated guarded 0.1650 m/s (selected weight 0); fixed guarded 0.1785 m/s. Corrected epoch timing and explicit missing-link withholding. Production geometry remains disabled.

## Increment 4 — reference-free mixed-IQ motion diagnostic

[Audit](mixed-iq-motion.md) · [code](mixed-iq-motion.mjs) · [results](mixed-iq-motion-results.json). Room-motion only, not geometry. Guarded Brier .2737 vs radar .1683 on paired held-out frames; hidden gain and illumination create many false alarms. No production promotion.

## Increment 5 — timestamp-aware mixed-IQ contrast

[Audit](overlap-motion.md) · [code](overlap-motion.mjs) · [results](overlap-motion-results.json). Known timing improves common-burst suppression, but hidden offsets trigger 96/96 negative-window false positives; pooled guarded Brier .1904 vs nuisance-trained radar .1631. No promotion.


## Increment 6 — asymmetric motion suppression

[Audit](robust-motion.md) · [code](robust-motion.mjs) · [results](robust-motion-results.json). Nominal synthetic gains do not establish weak-echo safety.

## Increment 7 — paired weak-reflection falsification

[Audit](weak-reflection-audit.md) · [code](weak-reflection-audit.mjs) · [results](weak-reflection-audit-results.json). Global negative corrections introduce missed motion at weak echo strength. Worst-group tuning selects zero SDR weight.

## Increment 8 — regional sensitivity and specificity audit

[Audit](regional-sensitivity.md) · [code](regional-sensitivity.mjs) · [results](regional-sensitivity-results.json). 960 synthetic calibration sessions, 1056 distinct held-out IDs and 1152 windows including paired weak echoes. Two nominal regions pass fixed probe bounds; none pass all three tested conditions. Nominal regional suppression trades four false positives for four new misses on pooled radar-available windows; all-condition policy is exact radar fallback. Heuristic radar possible-region sets omit truth in 52/352 available motion windows. Multipath can satisfy sensitivity without specificity. No spatial reconstruction or production promotion.

## Increment 9 — simultaneous region-support calibration

[Audit](region-support.md) · [code](region-support.mjs) · [results](region-support-results.json). Worst-group support improves all-target region coverage to 99.36% in available synthetic motion windows at the cost of retaining 93.9 m² on average. No spatial precision gain; robust SDR correction rejected.

## Increment 10 — aggregate mixed-IQ spatial fingerprints

[Audit](aggregate-fingerprint.md) · [code](aggregate-fingerprint.mjs) · [results](aggregate-fingerprint-results.json). Same probe budget for point and area fingerprints; five receive-only mixed complex observations, no separate source channels. Radar F1 93.09%, point 81.13%, area 88.92%, guarded exact radar after conservative tuning. Center-only improvement fails off-grid transfer. Fixed height and synthetic stable surveyed maps; production geometry disabled.


## Count-conditioned covariance and pair residuals (2026-12-11)

[Audit](covariance-pair.md), [code](covariance-pair.mjs), [results](covariance-pair-results.json). Independent residual probes model correlated mixed-IQ features and count/separation-dependent pair errors; tuning selects guard weight 0. Synthetic only; production geometry disabled.

## Gain nuisance and mixed-IQ shape audit (2026-12-11)

[Audit](gain-shape-audit.md) · [code](gain-shape-audit.mjs) · [results](gain-shape-audit-results.json). Constant scalar gain invariance does not establish source or spatial identifiability. New hidden gain-step, source-shape and noise-shift controls. Synthetic only, no production activation.

## Frequency-selective spectral-ratio audit

[Report](spectral-ratio-audit.md) · [code](spectral-ratio-audit.mjs) · [results](spectral-ratio-audit-results.json). Paired synthetic F1 radar 92.28%, fourth moment 89.39%, two-bin log ratio 81.48%; hidden frequency, overlap and filter shifts each cause 18/18 false nonempty predictions for ratio fusion. Both guards select zero. No physical or production promotion.
